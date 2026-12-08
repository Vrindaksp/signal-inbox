import type { Note } from "@/lib/types";
import { db, iso, type Row } from "../db";

function toNote(row: Row): Note {
  return { id: row.id, content: row.content, createdAt: iso(row.created_at) };
}

export async function listNotes(userId: string): Promise<Note[]> {
  const rows = await db()`
    select * from quick_notes where user_id = ${userId} order by created_at desc limit 100`;
  return rows.map(toNote);
}

export async function createNote(userId: string, content: string): Promise<Note> {
  const rows = await db()`insert into quick_notes (user_id, content) values (${userId}, ${content}) returning *`;
  return toNote(rows[0]);
}

export async function deleteNote(userId: string, id: string): Promise<boolean> {
  const rows = await db()`delete from quick_notes where id = ${id} and user_id = ${userId} returning id`;
  return rows.length > 0;
}
