package com.bigil.daybook;

import android.Manifest;
import android.database.Cursor;
import android.net.Uri;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "BigilSms",
    permissions = {
        @Permission(
            alias = "sms",
            strings = { Manifest.permission.READ_SMS }
        )
    }
)
public class BigilSmsPlugin extends Plugin {

    @PluginMethod
    public void checkPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("sms") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("sms", call, "smsPermissionCallback");
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("sms") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void scanRecentSms(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            call.reject("SMS permission not granted");
            return;
        }

        int days = call.getInt("days", 14);
        long cutoffMs = System.currentTimeMillis() - (days * 24L * 60L * 60L * 1000L);
        JSArray messages = new JSArray();

        Uri uri = Uri.parse("content://sms/inbox");
        String[] projection = new String[] { "address", "body", "date" };
        String selection = "date >= ?";
        String[] selectionArgs = new String[] { String.valueOf(cutoffMs) };

        try (Cursor cursor = getContext().getContentResolver().query(
            uri,
            projection,
            selection,
            selectionArgs,
            "date DESC LIMIT 200"
        )) {
            if (cursor != null) {
                int addrIdx = cursor.getColumnIndex("address");
                int bodyIdx = cursor.getColumnIndex("body");
                int dateIdx = cursor.getColumnIndex("date");

                while (cursor.moveToNext()) {
                    String sender = addrIdx >= 0 ? cursor.getString(addrIdx) : "";
                    String body = bodyIdx >= 0 ? cursor.getString(bodyIdx) : "";
                    long dateMs = dateIdx >= 0 ? cursor.getLong(dateIdx) : System.currentTimeMillis();

                    if (body == null) continue;
                    String lower = body.toLowerCase();
                    // Privacy first: only pass bank/UPI/card debit/credit alerts; skip OTPs locally in Java
                    if (lower.contains("otp") || lower.contains("one time password") || lower.contains("verification code")) {
                        continue;
                    }
                    boolean looksFinancial =
                        lower.contains("debited") ||
                        lower.contains("credited") ||
                        lower.contains("spent") ||
                        lower.contains("paid") ||
                        lower.contains("received") ||
                        lower.contains("withdrawn");
                    if (!looksFinancial) continue;

                    JSObject item = new JSObject();
                    item.put("sender", sender != null ? sender : "SMS");
                    item.put("body", body);
                    item.put("timestampMs", dateMs);
                    messages.put(item);
                }
            }
        } catch (Exception e) {
            call.reject("Could not read SMS inbox: " + e.getMessage());
            return;
        }

        JSObject ret = new JSObject();
        ret.put("messages", messages);
        call.resolve(ret);
    }
}
