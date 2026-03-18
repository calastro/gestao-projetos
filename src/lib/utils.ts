import { type ClassValue, clsx } from "clsx";
import { format, formatDistanceToNowStrict, isAfter, isBefore, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | null, pattern = "dd MMM") {
  if (!value) {
    return "Sem data";
  }

  return format(new Date(value), pattern, { locale: ptBR });
}

export function formatRelativeDate(value?: string | null) {
  if (!value) {
    return "Sem prazo";
  }

  return formatDistanceToNowStrict(new Date(value), {
    addSuffix: true,
    locale: ptBR,
  });
}

export function getDueState(value?: string | null, completedAt?: string | null) {
  if (!value || completedAt) {
    return "neutral" as const;
  }

  const dueDate = new Date(value);
  const now = new Date();

  if (isBefore(dueDate, now) && !isToday(dueDate)) {
    return "overdue" as const;
  }

  const upcomingWindow = new Date();
  upcomingWindow.setDate(upcomingWindow.getDate() + 7);

  if (isAfter(dueDate, now) && isBefore(dueDate, upcomingWindow)) {
    return "upcoming" as const;
  }

  if (isToday(dueDate)) {
    return "today" as const;
  }

  return "neutral" as const;
}

export function percent(current: number, target: number) {
  if (!target || target <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((current / target) * 100));
}

export function isDoneList(name: string) {
  const normalized = name.trim().toLowerCase();
  return ["done", "concluido", "concluida", "finalizado", "finalizada"].some((value) =>
    normalized.includes(value),
  );
}

export function initials(value?: string | null) {
  if (!value) {
    return "NA";
  }

  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function currencyCompact(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
