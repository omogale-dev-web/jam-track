-- Run once in the Supabase SQL editor. Lets a test have up to 20 questions.
alter table exams drop constraint if exists exams_question_count_check;
alter table exams add constraint exams_question_count_check check (question_count between 1 and 20);
