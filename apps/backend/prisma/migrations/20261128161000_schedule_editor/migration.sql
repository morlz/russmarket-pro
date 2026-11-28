BEGIN;

-- CreateEnum
CREATE TYPE "ScheduleEmployeeRole" AS ENUM ('AGENT');
CREATE TYPE "ScheduleTemplateKind" AS ENUM ('MORNING', 'DAY', 'EVENING');

-- CreateTable
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "ScheduleEmployeeRole" NOT NULL,
    "weeklyHours" INTEGER NOT NULL,
    "avatarKey" TEXT,
    "displayOrder" INTEGER NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "employees_weeklyHours_check" CHECK ("weeklyHours" BETWEEN 0 AND 168)
);

CREATE TABLE "shift_templates" (
    "id" TEXT NOT NULL,
    "kind" "ScheduleTemplateKind" NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,

    CONSTRAINT "shift_templates_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "shift_templates_times_check" CHECK (
        "startMinute" BETWEEN 0 AND 1439 AND
        "endMinute" BETWEEN 0 AND 1439 AND
        "startMinute" <> "endMinute"
    )
);

CREATE TABLE "shifts" (
    "scheduleId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "templateId" TEXT,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("scheduleId", "employeeId", "date"),
    CONSTRAINT "shifts_times_check" CHECK (
        "startMinute" BETWEEN 0 AND 1439 AND
        "endMinute" BETWEEN 0 AND 1439 AND
        "startMinute" <> "endMinute"
    )
);

-- CreateIndex
CREATE UNIQUE INDEX "employees_displayOrder_key" ON "employees"("displayOrder");
CREATE UNIQUE INDEX "shift_templates_kind_key" ON "shift_templates"("kind");
CREATE INDEX "shifts_scheduleId_date_idx" ON "shifts"("scheduleId", "date");

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_scheduleId_fkey"
    FOREIGN KEY ("scheduleId") REFERENCES "schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "shift_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Initialize the synthetic demo without overwriting an existing default schedule.
INSERT INTO "schedules" ("id", "updatedAt") VALUES ('default', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "employees" ("id", "fullName", "role", "weeklyHours", "avatarKey", "displayOrder") VALUES
    ('alina', 'Кузнецова Алина', 'AGENT', 24, 'alina', 1),
    ('timur', 'Волков Тимур', 'AGENT', 24, 'timur', 2),
    ('viktoria', 'Морозова Виктория', 'AGENT', 24, 'viktoria', 3),
    ('artem', 'Соколов Артём', 'AGENT', 24, 'artem', 4),
    ('polina', 'Лебедева Полина', 'AGENT', 24, 'polina', 5),
    ('kirill', 'Новиков Кирилл', 'AGENT', 24, 'kirill', 6),
    ('darya', 'Ерохина Дарья', 'AGENT', 24, 'darya', 7),
    ('egor', 'Гаврилов Егор', 'AGENT', 24, 'egor', 8)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "shift_templates" ("id", "kind", "startMinute", "endMinute") VALUES
    ('morning', 'MORNING', 420, 900),
    ('day', 'DAY', 600, 1080),
    ('evening', 'EVENING', 900, 1380)
ON CONFLICT ("id") DO NOTHING;

COMMIT;
