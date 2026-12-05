// Copy-paste friendly DB helpers. Each takes the supabase client as an argument,
// so they work in any app that has its own client.
import type { SupabaseClient } from '@supabase/supabase-js'

export type Profile = {
  user_id: string
  nickname: string
  description: string | null
}

export type Conversation = {
  id: string
  owner_id: string | null
  type: 'DM' | 'GC'
}

/** All profiles (RLS: any authenticated user can view all). */
export async function listUsers(supabase: SupabaseClient): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, nickname, description')
    .order('nickname')
  if (error) throw error
  return data
}

/** Sends a DM to `toId`; the DB function creates the DM conversation if needed. */
export async function sendDm(
  supabase: SupabaseClient,
  toId: string,
  content: string,
): Promise<void> {
  const { error } = await supabase.rpc('send_dm', { content, to_id: toId })
  if (error) throw error
}

/** Conversations the current user is a member of (filtered by RLS). */
export async function listMyConversations(
  supabase: SupabaseClient,
): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from('conversations')
    .select('id, owner_id, type')
  if (error) throw error
  return data
}

export type Message = {
  id: string
  conversation_id: string
  from_id: string
  content: string
  created_at: string
}

/** Messages in one conversation, oldest first (RLS: only if you're a member). */
export async function listMessages(
  supabase: SupabaseClient,
  conversationId: string,
): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('id, conversation_id, from_id, content, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at')
  if (error) throw error
  return data
}

/**
 * Live feed of new messages the current user can see (RLS applies).
 * Requires: `alter publication supabase_realtime add table public.messages;`
 * Returns an unsubscribe function.
 */
export function subscribeToMessages(
  supabase: SupabaseClient,
  onInsert: (message: Message) => void,
  onStatus?: (status: string, err?: Error) => void,
): () => void {
  let channel: ReturnType<SupabaseClient['channel']> | null = null
  let cancelled = false

  ;(async () => {
    // Make sure realtime uses the user's JWT (not the anon key), otherwise RLS
    // for `authenticated` filters out every event and you get nothing.
    const { data } = await supabase.auth.getSession()
    await supabase.realtime.setAuth(data.session?.access_token ?? null)
    if (cancelled) return

    // Unique topic: reusing a name can return a channel that's still being removed.
    channel = supabase
      .channel(`messages-feed-${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => onInsert(payload.new as Message),
      )
      .subscribe((status, err) => onStatus?.(status, err))
  })()

  return () => {
    cancelled = true
    if (channel) supabase.removeChannel(channel)
  }
}

// Shared channel name for presence; must be the same for every client.
const ONLINE_TOPIC = 'online-users'
// supabase.channel(name) returns an existing channel with that name, even one
// that is still being removed, so wait for the previous removal to finish first.
let onlineRemoval: Promise<unknown> = Promise.resolve()

/**
 * Marks the current user as online and reports the ids of everyone online.
 * Uses Realtime Presence (no table needed). Returns an unsubscribe function.
 */
export function subscribeToOnlineUsers(
  supabase: SupabaseClient,
  myUserId: string,
  onChange: (onlineUserIds: string[]) => void,
): () => void {
  let channel: ReturnType<SupabaseClient['channel']> | null = null
  let cancelled = false

  ;(async () => {
    await onlineRemoval
    if (cancelled) return
    const ch = supabase.channel(ONLINE_TOPIC, {
      config: { presence: { key: myUserId } },
    })
    channel = ch
    ch.on('presence', { event: 'sync' }, () => {
      // presence keys are user ids (several tabs of one user share a key)
      onChange(Object.keys(ch.presenceState()))
    }).subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track({ online_at: new Date().toISOString() })
      }
    })
  })()

  return () => {
    cancelled = true
    if (channel) onlineRemoval = supabase.removeChannel(channel)
  }
}

// ---------- Groups ----------

export type Member = {
  conversation_id: string
  user_id: string
  created_at: string
}

/**
 * Creates a group via create_gc_conversation() (owner = you, added as member),
 * then adds `memberIds` as the owner. Not atomic: if adding members fails,
 * the group still exists with just you in it.
 */
export async function createGroup(
  supabase: SupabaseClient,
  memberIds: string[],
): Promise<string> {
  const { data: conversationId, error } = await supabase.rpc('create_gc_conversation')
  if (error) throw error

  if (memberIds.length > 0) {
    const { error: mErr } = await supabase
      .from('conversation_members')
      .insert(memberIds.map((user_id) => ({ conversation_id: conversationId, user_id })))
    if (mErr) throw mErr
  }
  return conversationId as string
}

/** Owner only (RLS). */
export async function addGroupMember(
  supabase: SupabaseClient,
  conversationId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('conversation_members')
    .insert({ conversation_id: conversationId, user_id: userId })
  if (error) throw error
}

/** Owner only (RLS). Note: cascades and deletes that member's messages. */
export async function removeGroupMember(
  supabase: SupabaseClient,
  conversationId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('conversation_members')
    .delete()
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
  if (error) throw error
}

/** Owner only (RLS). Members and messages go with it (on delete cascade). */
export async function deleteGroup(
  supabase: SupabaseClient,
  conversationId: string,
): Promise<void> {
  const { error } = await supabase.from('conversations').delete().eq('id', conversationId)
  if (error) throw error
}

export async function listMembers(
  supabase: SupabaseClient,
  conversationId: string,
): Promise<Member[]> {
  const { data, error } = await supabase
    .from('conversation_members')
    .select('conversation_id, user_id, created_at')
    .eq('conversation_id', conversationId)
  if (error) throw error
  return data
}

/** Send to any conversation you're a member of (DM or group). from_id defaults to auth.uid(). */
export async function sendMessage(
  supabase: SupabaseClient,
  conversationId: string,
  content: string,
): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, content })
  if (error) throw error
}

/**
 * Live feed of conversation_members INSERT/DELETE (people added to / removed from
 * conversations, incl. group deletion via cascade).
 * Requires: `alter publication supabase_realtime add table public.conversation_members;`
 * INSERTs are filtered by RLS. DELETEs are NOT (Postgres can't check access to a
 * deleted row), so every subscriber gets them with only the primary key
 * (conversation_id, user_id); filter on the client.
 * Returns an unsubscribe function.
 */
export function subscribeToMembers(
  supabase: SupabaseClient,
  onChange: (event: 'INSERT' | 'DELETE', member: Pick<Member, 'conversation_id' | 'user_id'>) => void,
  onStatus?: (status: string, err?: Error) => void,
): () => void {
  let channel: ReturnType<SupabaseClient['channel']> | null = null
  let cancelled = false

  ;(async () => {
    const { data } = await supabase.auth.getSession()
    await supabase.realtime.setAuth(data.session?.access_token ?? null)
    if (cancelled) return

    channel = supabase
      .channel(`members-feed-${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'conversation_members' },
        (payload) => onChange('INSERT', payload.new as Member),
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'conversation_members' },
        (payload) => onChange('DELETE', payload.old as Member),
      )
      .subscribe((status, err) => onStatus?.(status, err))
  })()

  return () => {
    cancelled = true
    if (channel) supabase.removeChannel(channel)
  }
}
