export const STUDENT_NAMES = ["Om", "Nandini", "Palak"] as const;
export type StudentName = (typeof STUDENT_NAMES)[number];

export const QUESTION_TYPES = ["MCQ", "MSQ", "NAT"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Topic labels follow the IIT JAM Mathematics (MA) syllabus. */
export const TOPICS = [
  "Sequences and Series",
  "Functions of One Real Variable",
  "Functions of Several Variables",
  "Integral Calculus",
  "Differential Equations",
  "Basic Algebra",
  "Matrices",
  "Vector Spaces and Linear Transformations",
  "Group Theory",
] as const;
export const MIXED_TOPIC = "Full Syllabus (Mixed)";

export const LIMITS = {
  minQuestions: 1,
  maxQuestions: 12,
  minMinutes: 5,
  maxMinutes: 180,
  maxSubtopic: 80,
} as const;

export const OPTION_KEYS = ["A", "B", "C", "D"] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

/** MCQ/MSQ: chosen letters. NAT: the number as typed. */
export type Answer = OptionKey[] | string;
export type CorrectAnswer = { keys: OptionKey[] } | { value: number; min: number; max: number };

export interface Student {
  id: string;
  name: StudentName;
}

export interface Exam {
  id: string;
  title: string;
  topic: string;
  subtopic: string | null;
  difficulty: Difficulty;
  duration_minutes: number;
  question_count: number;
  max_score: number;
  created_by: string;
  created_at: string;
}

/** Safe to send to the browser during an examination. */
export interface PublicQuestion {
  id: string;
  position: number;
  type: QuestionType;
  statement: string;
  options: string[] | null;
  marks: number;
  negative_marks: number;
}

/** Server only until the student has submitted. */
export interface FullQuestion extends PublicQuestion {
  correct: CorrectAnswer;
  explanation: string;
  topic: string;
  difficulty: Difficulty;
}

export interface Attempt {
  id: string;
  exam_id: string;
  student_id: string;
  started_at: string;
  deadline: string;
  submitted_at: string | null;
  graded_at: string | null;
  score: number | null;
  max_score: number | null;
  correct_count: number | null;
  incorrect_count: number | null;
  unanswered_count: number | null;
  accuracy: number | null;
  time_taken_seconds: number | null;
}

export interface ResponseRow {
  attempt_id: string;
  question_id: string;
  answer: Answer | null;
  marked: boolean;
  is_correct: boolean | null;
  marks_awarded: number | null;
}

export const PUBLIC_QUESTION_COLUMNS = "id,position,type,statement,options,marks,negative_marks";
