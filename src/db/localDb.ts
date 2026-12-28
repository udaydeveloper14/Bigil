import Dexie, { type Table } from 'dexie';
import type {
  AchievementRecord,
  Budget,
  Category,
  Expense,
  Income,
  RecurringItem,
  SyncOutboxItem,
  TodoCompletion,
  TodoItem,
  UserSettings,
} from '../types';

export class BigilDatabase extends Dexie {
  settings!: Table<UserSettings, string>;
  categories!: Table<Category, string>;
  expenses!: Table<Expense, string>;
  income!: Table<Income, string>;
  budgets!: Table<Budget, string>;
  recurring!: Table<RecurringItem, string>;
  todos!: Table<TodoItem, string>;
  todoCompletions!: Table<TodoCompletion, string>;
  achievements!: Table<AchievementRecord, string>;
  outbox!: Table<SyncOutboxItem, number>;

  constructor() {
    super('bigil_daybook_v1');
    this.version(1).stores({
      settings: 'id',
      categories: 'id, kind, sortOrder, archived',
      expenses: 'id, localDate, categoryId, paymentMethod, needOrWant, updatedAt',
      income: 'id, localDate, categoryId, updatedAt',
      budgets: 'id, month, categoryId, [month+categoryId]',
      recurring: 'id, kind, active',
      todos: 'id, dueDate, archived, sortOrder, priority',
      todoCompletions: 'id, todoId, localDate, [todoId+localDate]',
      achievements: 'id, badgeKey',
      outbox: '++id, table, recordId, createdAt',
    });
  }
}

export const localDb = new BigilDatabase();

export async function clearAllLocalData(): Promise<void> {
  await localDb.transaction(
    'rw',
    [
      localDb.settings,
      localDb.categories,
      localDb.expenses,
      localDb.income,
      localDb.budgets,
      localDb.recurring,
      localDb.todos,
      localDb.todoCompletions,
      localDb.achievements,
      localDb.outbox,
    ],
    async () => {
      await Promise.all([
        localDb.settings.clear(),
        localDb.categories.clear(),
        localDb.expenses.clear(),
        localDb.income.clear(),
        localDb.budgets.clear(),
        localDb.recurring.clear(),
        localDb.todos.clear(),
        localDb.todoCompletions.clear(),
        localDb.achievements.clear(),
        localDb.outbox.clear(),
      ]);
    }
  );
}
