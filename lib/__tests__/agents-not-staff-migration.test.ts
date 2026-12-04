import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// Migration 494 on a real Postgres (PGlite): an AI agent joining a company no
// longer gets a staff (team_members) row, people still do, and staff rows
// already made for agents are switched off. Pilot finding, RUNNING-AGENTS.md.

const M494 = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/494_agents_not_staff.sql'), 'utf8')
const T = '00000000-0000-4000-8000-00000000000a'
const PERSON = '00000000-0000-4000-8000-0000000000a1'
const AGENT = '00000000-0000-4000-8000-0000000000a9'
const OLD_AGENT_EMAIL = 'agent-11111111-2222-4333-8444-555555555555@agents.getautoura.net'

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
    create table user_profiles (id uuid primary key, email text, full_name text);
    create table tenant_members (tenant_id uuid, user_id uuid, role text);
    create table team_members (id uuid primary key default gen_random_uuid(), tenant_id uuid, name text, email text,
      role text, user_id uuid, is_active boolean default true, unique (tenant_id, email));
    insert into team_members (tenant_id, name, email, role) values
      ('${T}', 'TEST old agent', '${OLD_AGENT_EMAIL}', 'staff'),
      ('${T}', 'Driver without email', null, 'staff'),
      ('${T}', 'Sara', 'sara@example.com', 'staff'),
      ('${T}', 'Lookalike', 'agent-1@agents.getautoura.net.example.com', 'staff');
  `)
  await db.exec(M494)
  await db.exec(`create trigger trg_link_team_member after insert on tenant_members for each row execute function link_team_member_on_membership();`)
})

describe('494 agents are not staff', () => {
  it('switches off staff rows already made for agents, and only those', async () => {
    const { rows } = await db.query<{ name: string; is_active: boolean }>('select name, is_active from team_members order by name')
    expect(rows).toEqual([
      { name: 'Driver without email', is_active: true },
      { name: 'Lookalike', is_active: true },
      { name: 'Sara', is_active: true },
      { name: 'TEST old agent', is_active: false },
    ])
  })

  it('gives a new person a staff row but not a new agent', async () => {
    await db.exec(`
      insert into auth.users (id, email, raw_user_meta_data) values
        ('${PERSON}', 'omar@example.com', '{"full_name":"Omar"}'),
        ('${AGENT}', 'agent-99999999-2222-4333-8444-555555555555@agents.getautoura.net', '{"full_name":"Res agent"}');
      insert into tenant_members values ('${T}', '${PERSON}', 'manager'), ('${T}', '${AGENT}', 'agent');
    `)
    const { rows } = await db.query<{ user_id: string; role: string }>('select user_id, role from team_members where user_id is not null')
    expect(rows).toEqual([{ user_id: PERSON, role: 'manager' }])
  })
})
