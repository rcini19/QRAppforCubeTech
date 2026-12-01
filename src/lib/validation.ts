import { z } from "zod";

export const registrationSchema = z.object({
  eventId: z.string().min(1, "Event is required"),
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address"),
  mobile: z
    .string()
    .trim()
    .regex(
      /^09\d{9}$/,
      "Enter an 11-digit Philippine mobile number starting with 09 (e.g. 09171234567)"
    ),
  joinWaitlist: z.boolean().optional().default(false),
});

export const ticketLookupSchema = z.object({
  ticketCode: z
    .string()
    .trim()
    .min(3, "Ticket code is required")
    .transform((s) => s.toUpperCase()),
  contact: z
    .string()
    .trim()
    .min(3, "Email address or mobile number is required"),
});

export const staffLoginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export const checkInSchema = z.object({
  eventId: z.string().min(1, "Please select an event"),
  ticketCode: z
    .string()
    .trim()
    .min(1, "Please enter or scan a ticket code"),
});

export const eventFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Event title must be at least 3 characters")
    .max(160, "Event title is too long"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(2000, "Description is too long"),
  venue: z
    .string()
    .trim()
    .min(3, "Venue is required")
    .max(200, "Venue is too long"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Start time must be in HH:MM format"),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "End time must be in HH:MM format"),
  capacity: z.coerce
    .number()
    .int("Capacity must be a whole number")
    .min(1, "Capacity must be at least 1")
    .max(100000, "Capacity is too large"),
  status: z.enum(["draft", "published", "closed"]).default("draft"),
});
