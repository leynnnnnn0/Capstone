import { z } from "zod";

export const ratingSchema = z.object({
  rating: z.number().int("Choose a rating.").min(1, "Choose a rating.").max(5, "Rating cannot exceed 5 stars."),
  comment: z.string().max(1000, "Comment must not exceed 1,000 characters.").optional(),
});
