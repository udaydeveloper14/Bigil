import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  GripVertical,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import type { TodoItem, TodoPriority } from '../types';
import { useBigil } from '../context/BigilContext';
import { formatFriendlyDate, formatTime12h } from '../lib/dates';
import { describeRepeatRule, isRecurringTodo, isTodoScheduledOnDate } from '../lib/recurrence';
import { DoodleCard } from '../components/DoodleCard';
import { CategoryDoodle, DoodleTick, EmptyDoodle } from '../components/Doodles';

type TodoTab = 'today' | 'upcoming' | 'recurring' | 'completed';

export function TodosPage() {
  const {
    today,
    todos,
    todoCompletions,
    categories,
    openQuickAdd,
    toggleTodoCompletion,
    deleteTodo,
    updateTodo,
    reorderTodos,
    carryOverTodo,
  } = useBigil();

  const [tab, setTab] = useState<TodoTab>('today');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [editingTodo, setEditingTodo] = useState<TodoItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editPriority, setEditPriority] = useState<TodoPriority>('medium');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const completedKeySet = useMemo(
    () => new Set(todoCompletions.filter((c) => c.completed).map((c) => `${c.todoId}::${c.localDate}`)),
    [todoCompletions]
  );

  // Unfinished past non-recurring tasks offered for carry-over (never moved silently!)
  const overdueCarryOver = useMemo(
    () =>
      todos.filter(
        (t) =>
          !t.archived &&
          !isRecurringTodo(t) &&
          t.dueDate < today &&
          !completedKeySet.has(`${t.id}::${t.dueDate}`)
      ),
    [todos, today, completedKeySet]
  );

  const todayList = useMemo(
    () => todos.filter((t) => isTodoScheduledOnDate(t, today)),
    [todos, today]
  );

  const upcomingList = useMemo(
    () =>
      todos
        .filter((t) => !t.archived && !isRecurringTodo(t) && t.dueDate > today)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.sortOrder - b.sortOrder),
    [todos, today]
  );

  const recurringList = useMemo(
    () => todos.filter((t) => !t.archived && isRecurringTodo(t)),
    [todos]
  );

  const completedHistory = useMemo(() => {
    const map = new Map(todos.map((t) => [t.id, t]));
    return todoCompletions
      .filter((c) => c.completed && map.has(c.todoId))
      .sort((a, b) => b.localDate.localeCompare(a.localDate))
      .map((c) => ({ completion: c, todo: map.get(c.todoId)! }));
  }, [todos, todoCompletions]);

  const handleDropOn = (targetId: string) => {
    if (!draggingId || draggingId === targetId) return;
    const ids = todos.map((t) => t.id);
    const fromIdx = ids.indexOf(draggingId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const copy = [...ids];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDraggingId(null);
    void reorderTodos(copy);
  };

  const startEdit = (todo: TodoItem) => {
    setEditingTodo(todo);
    setEditTitle(todo.title);
    setEditNotes(todo.notes);
    setEditDate(todo.dueDate);
    setEditTime(todo.dueTime ?? '');
    setEditPriority(todo.priority);
  };

  const saveEdit = async () => {
    if (!editingTodo || !editTitle.trim()) return;
    await updateTodo({
      ...editingTodo,
      title: editTitle.trim(),
      notes: editNotes.trim(),
      dueDate: editDate,
      dueTime: editTime ? editTime : null,
      priority: editPriority,
    });
    setEditingTodo(null);
  };

  const renderCard = (todo: TodoItem, dateForToggle: string, idx: number, allowDrag: boolean) => {
    const done = completedKeySet.has(`${todo.id}::${dateForToggle}`);
    const cat = todo.categoryId ? catMap.get(todo.categoryId) : undefined;
    const tilt = idx % 3 === 0 ? -0.9 : idx % 3 === 1 ? 0.7 : -0.3;
    const repeatLabel = describeRepeatRule(todo);

    return (
      <div
        key={`${todo.id}-${dateForToggle}`}
        draggable={allowDrag}
        onDragStart={() => setDraggingId(todo.id)}
        onDragOver={(e) => {
          if (allowDrag) e.preventDefault();
        }}
        onDrop={() => {
          if (allowDrag) handleDropOn(todo.id);
        }}
        className={draggingId === todo.id ? 'opacity-60' : ''}
      >
        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={{ left: 0.05, right: 0.35 }}
          onDragEnd={(_e, info) => {
            if (info.offset.x > 85) {
              void toggleTodoCompletion(todo.id, dateForToggle);
            }
          }}
        >
          <DoodleCard
            seed={todo.title.length + idx * 7}
            tiltDeg={tilt}
            completed={done}
            className="p-4"
          >
            <div className="flex items-start gap-3">
              {allowDrag && (
                <div
                  className="mt-1 text-[var(--text-muted)]/60 cursor-grab hidden sm:block"
                  aria-hidden="true"
                  title="Drag to reorder"
                >
                  <GripVertical className="w-4 h-4" />
                </div>
              )}

              <button
                type="button"
                onClick={() => void toggleTodoCompletion(todo.id, dateForToggle)}
                className="flex-1 flex items-start gap-3 text-left min-h-[44px]"
                aria-pressed={done}
                aria-label={`${done ? 'Mark incomplete' : 'Complete'}: ${todo.title}`}
              >
                <DoodleTick checked={done} />
                <div className="flex-1 min-w-0">
                  <div className="relative inline-block max-w-full">
                    <p
                      className={`text-[15px] font-medium leading-snug transition-colors ${
                        done ? 'text-[var(--text-muted)]' : 'text-[var(--text)]'
                      }`}
                    >
                      {todo.title}
                    </p>
                    {done && (
                      <motion.span
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.32, ease: 'easeOut' }}
                        className="absolute left-0 right-0 top-1/2 h-[2.5px] bg-[var(--positive)] origin-left rounded-full opacity-80 -rotate-[1deg]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  {todo.notes && (
                    <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">{todo.notes}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/5 text-[var(--text-muted)] capitalize">
                      {todo.priority}
                    </span>
                    {todo.dueTime && (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatTime12h(todo.dueTime)}
                      </span>
                    )}
                    {tab === 'upcoming' && (
                      <span className="text-[11px] text-[var(--accent-text)] font-medium">
                        {formatFriendlyDate(todo.dueDate, today)}
                      </span>
                    )}
                    {repeatLabel && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Repeat className="w-3 h-3" />
                        {repeatLabel}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <CategoryDoodle kind={cat?.icon} color={cat?.color ?? '#C96442'} className="w-8 h-8 opacity-85" />
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => startEdit(todo)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)]"
                    aria-label={`Edit ${todo.title}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTodo(todo.id)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                    aria-label={`Delete ${todo.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </DoodleCard>
        </motion.div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold tracking-tight">To-dos</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Swipe right to tick off, drag to reorder, or plan ahead.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openQuickAdd('todo', today)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          <span>New task</span>
        </button>
      </header>

      {/* Carry-over prompt (unfinished past tasks are offered, never moved silently) */}
      {overdueCarryOver.length > 0 && (
        <section className="glass-card p-4 border-l-4 border-l-[var(--warning)] space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold">Unfinished from earlier</h2>
            <span className="text-xs text-[var(--text-muted)]">Move only what still matters</span>
          </div>
          <ul className="space-y-2">
            {overdueCarryOver.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">Was due {formatFriendlyDate(t.dueDate, today)}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void carryOverTodo(t.id, today)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-semibold inline-flex items-center gap-1 min-h-[36px]"
                  >
                    <span>Move to today</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTodo(t.id)}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                    aria-label={`Dismiss ${t.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tabs */}
      <div className="grid grid-cols-4 border-b border-[var(--surface-border)]">
        {(
          [
            { id: 'today', label: 'Today', count: todayList.length },
            { id: 'upcoming', label: 'Soon', count: upcomingList.length },
            { id: 'recurring', label: 'Repeat', count: recurringList.length },
            { id: 'completed', label: 'Done', count: completedHistory.length },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-1 sm:px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap min-h-[44px] transition-colors flex items-center justify-center gap-1 ${
              tab === t.id
                ? 'border-[var(--accent)] text-[var(--accent-text)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <span>{t.label}</span>
            <span className="text-[11px] opacity-75 money-num">({t.count})</span>
          </button>
        ))}
      </div>

      {/* Lists */}
      {tab === 'today' && (
        todayList.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <EmptyDoodle variant="todos" />
            <p className="text-sm text-[var(--text-muted)] mt-2">
              Nothing on today&apos;s list. Enjoy the calm, or jot down a note.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {todayList.map((t, idx) => renderCard(t, today, idx, true))}
          </div>
        )
      )}

      {tab === 'upcoming' && (
        upcomingList.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <EmptyDoodle variant="todos" />
            <p className="text-sm text-[var(--text-muted)] mt-2">
              No future one-off tasks planned yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingList.map((t, idx) => renderCard(t, t.dueDate, idx, false))}
          </div>
        )
      )}

      {tab === 'recurring' && (
        recurringList.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <EmptyDoodle variant="todos" />
            <p className="text-sm text-[var(--text-muted)] mt-2">
              No repeating tasks yet. Choose a repeat rule when adding a task.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recurringList.map((t, idx) => renderCard(t, today, idx, false))}
          </div>
        )
      )}

      {tab === 'completed' && (
        completedHistory.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <EmptyDoodle variant="todos" />
            <p className="text-sm text-[var(--text-muted)] mt-2">
              Completed tasks will appear here as a record of your days.
            </p>
          </div>
        ) : (
          <div className="glass-card p-4 divide-y divide-[var(--surface-border)]">
            {completedHistory.map(({ completion, todo }) => (
              <div key={completion.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <DoodleTick checked />
                  <div className="min-w-0">
                    <p className="text-sm font-medium line-through text-[var(--text-muted)] truncate">
                      {todo.title}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatFriendlyDate(completion.localDate, today)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleTodoCompletion(todo.id, completion.localDate)}
                  className="text-xs text-[var(--accent-text)] px-2 py-1 min-h-[36px]"
                >
                  Undo
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* Edit Todo Modal */}
      {editingTodo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
          onClick={() => setEditingTodo(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit task"
            className="glass-strong w-full max-w-md rounded-3xl p-5 space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-xl font-semibold">Edit task</h2>
              <button
                type="button"
                onClick={() => setEditingTodo(null)}
                className="touch-target rounded-xl flex items-center justify-center text-[var(--text-muted)]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
            />
            <textarea
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              rows={2}
              placeholder="Notes"
              className="w-full px-3 py-2 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm resize-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
              />
              <input
                type="time"
                value={editTime}
                onChange={(e) => setEditTime(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
              />
            </div>
            <select
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value as TodoPriority)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--bg-elevated)] text-sm"
            >
              <option value="low">Low priority</option>
              <option value="medium">Medium priority</option>
              <option value="high">High priority</option>
            </select>
            <button
              type="button"
              onClick={() => void saveEdit()}
              className="w-full min-h-[46px] rounded-2xl bg-[var(--accent)] text-white font-semibold"
            >
              Save changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
