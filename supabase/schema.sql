-- JAM TRACK schema. Run once in the Supabase SQL editor (safe to run again).
-- Every table has Row Level Security on and NO policies: the public (anon) and
-- authenticated keys can read and write nothing. Only the server, using the
-- service-role key, touches this data.

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name in ('Om', 'Nandini', 'Palak')),
  code_hash text not null,
  session_version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  topic text not null,
  subtopic text,
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  duration_minutes integer not null check (duration_minutes between 5 and 180),
  question_count integer not null check (question_count between 1 and 15),
  max_score numeric(7,2) not null,
  created_by uuid not null references students(id),
  created_at timestamptz not null default now()
);

create table if not exists exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams(id) on delete cascade,
  position integer not null,
  type text not null check (type in ('MCQ', 'MSQ', 'NAT')),
  statement text not null,
  options jsonb,
  correct jsonb not null,
  explanation text not null,
  topic text not null,
  difficulty text not null,
  marks numeric(4,2) not null check (marks > 0),
  negative_marks numeric(8,6) not null default 0 check (negative_marks >= 0),
  unique (exam_id, position)
);

create table if not exists exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams(id) on delete cascade,
  student_id uuid not null references students(id),
  started_at timestamptz not null default now(),
  deadline timestamptz not null,
  submitted_at timestamptz,
  graded_at timestamptz,
  score numeric(7,2),
  max_score numeric(7,2),
  correct_count integer,
  incorrect_count integer,
  unanswered_count integer,
  accuracy numeric(5,2),
  time_taken_seconds integer,
  -- One attempt per student per exam. This also prevents duplicate active attempts.
  unique (exam_id, student_id)
);

create table if not exists exam_responses (
  attempt_id uuid not null references exam_attempts(id) on delete cascade,
  question_id uuid not null references exam_questions(id) on delete cascade,
  answer jsonb,
  marked boolean not null default false,
  is_correct boolean,
  marks_awarded numeric(8,6),
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

create index if not exists exam_questions_topic_idx on exam_questions (topic);
create index if not exists exam_attempts_student_idx on exam_attempts (student_id);
create index if not exists exam_attempts_open_idx on exam_attempts (deadline) where submitted_at is null;
create index if not exists exams_created_idx on exams (created_at desc);

alter table students enable row level security;
alter table exams enable row level security;
alter table exam_questions enable row level security;
alter table exam_attempts enable row level security;
alter table exam_responses enable row level security;

revoke all on students, exams, exam_questions, exam_attempts, exam_responses from anon, authenticated;
grant all on students, exams, exam_questions, exam_attempts, exam_responses to service_role;

-- Save a whole examination in one transaction.
create or replace function create_exam(p_exam jsonb, p_questions jsonb)
returns uuid language plpgsql set search_path = public as $$
declare v_id uuid;
begin
  insert into exams (title, topic, subtopic, difficulty, duration_minutes, question_count, max_score, created_by)
  values (p_exam->>'title', p_exam->>'topic', p_exam->>'subtopic', p_exam->>'difficulty',
          (p_exam->>'duration_minutes')::int, jsonb_array_length(p_questions),
          (p_exam->>'max_score')::numeric, (p_exam->>'created_by')::uuid)
  returning id into v_id;

  insert into exam_questions (exam_id, position, type, statement, options, correct, explanation,
                              topic, difficulty, marks, negative_marks)
  select v_id, q.position, q.type, q.statement, q.options, q.correct, q.explanation,
         q.topic, q.difficulty, q.marks, q.negative_marks
  from jsonb_to_recordset(p_questions) as q(
    position int, type text, statement text, options jsonb, correct jsonb, explanation text,
    topic text, difficulty text, marks numeric, negative_marks numeric);

  return v_id;
end $$;

-- Start (or resume) an attempt. The deadline is set by the database clock, once.
create or replace function start_attempt(p_exam uuid, p_student uuid)
returns setof exam_attempts language plpgsql set search_path = public as $$
begin
  insert into exam_attempts (exam_id, student_id, started_at, deadline)
  select e.id, p_student, now(), now() + make_interval(mins => e.duration_minutes)
  from exams e where e.id = p_exam
  on conflict (exam_id, student_id) do nothing;

  return query select * from exam_attempts where exam_id = p_exam and student_id = p_student;
end $$;

-- Autosave one answer. Refused after submission or after the deadline
-- (3 seconds of grace for requests already in flight).
create or replace function save_response(p_attempt uuid, p_student uuid, p_question uuid,
                                         p_answer jsonb, p_marked boolean)
returns text language plpgsql set search_path = public as $$
declare a exam_attempts;
begin
  select * into a from exam_attempts where id = p_attempt and student_id = p_student for update;
  if not found then return 'not_found'; end if;
  if a.submitted_at is not null or now() > a.deadline + interval '3 seconds' then return 'closed'; end if;
  if not exists (select 1 from exam_questions where id = p_question and exam_id = a.exam_id) then
    return 'not_found';
  end if;

  insert into exam_responses (attempt_id, question_id, answer, marked, updated_at)
  values (p_attempt, p_question, nullif(p_answer, 'null'::jsonb), p_marked, now())
  on conflict (attempt_id, question_id)
  do update set answer = excluded.answer, marked = excluded.marked, updated_at = now();
  return 'saved';
end $$;

-- Close an attempt (no more answers accepted). Grading happens afterwards in the app.
create or replace function close_attempt(p_attempt uuid)
returns void language sql set search_path = public as $$
  update exam_attempts set submitted_at = least(now(), deadline)
  where id = p_attempt and submitted_at is null;
$$;

create or replace function close_expired_attempts()
returns void language sql set search_path = public as $$
  update exam_attempts set submitted_at = deadline
  where submitted_at is null and now() > deadline + interval '3 seconds';
$$;

-- Store a grade calculated by the application, atomically and only once.
create or replace function record_grade(p_attempt uuid, p_summary jsonb, p_responses jsonb)
returns void language plpgsql set search_path = public as $$
begin
  update exam_attempts set
    score = (p_summary->>'score')::numeric,
    max_score = (p_summary->>'max_score')::numeric,
    correct_count = (p_summary->>'correct_count')::int,
    incorrect_count = (p_summary->>'incorrect_count')::int,
    unanswered_count = (p_summary->>'unanswered_count')::int,
    accuracy = (p_summary->>'accuracy')::numeric,
    time_taken_seconds = extract(epoch from (submitted_at - started_at))::int,
    graded_at = now()
  where id = p_attempt and submitted_at is not null and graded_at is null;
  if not found then return; end if;

  insert into exam_responses (attempt_id, question_id, is_correct, marks_awarded)
  select p_attempt, r.question_id, r.is_correct, r.marks_awarded
  from jsonb_to_recordset(p_responses) as r(question_id uuid, is_correct boolean, marks_awarded numeric)
  on conflict (attempt_id, question_id)
  do update set is_correct = excluded.is_correct, marks_awarded = excluded.marks_awarded;
end $$;

revoke execute on function create_exam(jsonb, jsonb), start_attempt(uuid, uuid),
  save_response(uuid, uuid, uuid, jsonb, boolean), close_attempt(uuid), close_expired_attempts(),
  record_grade(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function create_exam(jsonb, jsonb), start_attempt(uuid, uuid),
  save_response(uuid, uuid, uuid, jsonb, boolean), close_attempt(uuid), close_expired_attempts(),
  record_grade(uuid, jsonb, jsonb) to service_role;
