create table if not exists classes (
  id text primary key,
  name text not null
);

create table if not exists students (
  id text primary key,
  first text not null,
  last text not null,
  class_id text references classes(id) on delete restrict,
  photo text default '',
  public boolean default false
);

create table if not exists plants (
  id text primary key,
  name text not null,
  code text unique not null,
  student_id text unique references students(id) on delete set null,
  photo text default '',
  about text default '',
  care text default '',
  place text default '',
  supervisor text default '',
  demo boolean default false
);

create table if not exists settings (
  id text primary key default 'settings',
  url text default '',
  hash text default '',
  salt text default ''
);

insert into settings (id) values ('settings') on conflict do nothing;

alter table classes enable row level security;
alter table students enable row level security;
alter table plants enable row level security;
alter table settings enable row level security;
