import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import {
  listUsers,
  sendDm,
  listMyConversations,
  listMessages,
  subscribeToMessages,
  subscribeToOnlineUsers,
  subscribeToMembers,
  createGroup,
  addGroupMember,
  removeGroupMember,
  deleteGroup,
  listMembers,
  sendMessage,
  type Member,

  type Profile,
  type Conversation,
  type Message,
} from './lib/db'

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : JSON.stringify(e)
}

function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')

  async function run(kind: 'in' | 'up') {
    setMsg('')
    const { error } =
      kind === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setMsg(error ? error.message : kind === 'up' ? 'Signed up (confirm email if required)' : '')
  }

  return (
    <section>
      <h2>Sign in</h2>
      <input placeholder="email" value={email} onChange={(e) => setEmail(e.target.value)} />{' '}
      <input placeholder="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />{' '}
      <button onClick={() => run('in')}>Sign in</button>{' '}
      <button onClick={() => run('up')}>Sign up</button>
      {msg && <p className="error">{msg}</p>}
    </section>
  )
}

function OnlineList({ users, myId }: { users: Profile[]; myId: string }) {
  const [online, setOnline] = useState<string[]>([])
  const [joinMs, setJoinMs] = useState<number | null>(null)

  useEffect(() => {
    const start = performance.now()
    let seenSelf = false
    return subscribeToOnlineUsers(supabase, myId, (ids) => {
      setOnline(ids)
      if (!seenSelf && ids.includes(myId)) {
        seenSelf = true
        setJoinMs(Math.round(performance.now() - start))
      }
    })
  }, [myId])

  const sorted = [...users].sort(
    (a, b) => Number(online.includes(b.user_id)) - Number(online.includes(a.user_id)),
  )

  return (
    <section>
      <h2>
        Online / offline ({online.length} online)
      </h2>
      <small>you went online after: {joinMs === null ? '…' : `${joinMs} ms`}</small>
      <ul className="presence">
        {sorted.map((u) => (
          <li key={u.user_id}>
            <span className={online.includes(u.user_id) ? 'dot on' : 'dot'} />
            {u.nickname}
            {u.user_id === myId && ' (you)'}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Users({ users, onLoad }: { users: Profile[]; onLoad: () => void }) {
  return (
    <section>
      <h2>Users (profiles)</h2>
      <button onClick={onLoad}>Load users</button>
      <pre>{JSON.stringify(users, null, 2)}</pre>
    </section>
  )
}

function SendDm({ users, myId }: { users: Profile[]; myId: string }) {
  const [to, setTo] = useState('')
  const [content, setContent] = useState('')
  const [msg, setMsg] = useState('')

  async function send() {
    setMsg('')
    try {
      await sendDm(supabase, to, content)
      setMsg('Sent ✔')
      setContent('')
    } catch (e) {
      setMsg(errMsg(e))
    }
  }

  return (
    <section>
      <h2>Send DM (send_dm)</h2>
      <select value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="">— pick user (load users first) —</option>
        {users
          .filter((u) => u.user_id !== myId)
          .map((u) => (
            <option key={u.user_id} value={u.user_id}>
              {u.nickname}
            </option>
          ))}
      </select>
      <br />
      <textarea rows={3} cols={50} value={content} onChange={(e) => setContent(e.target.value)} />
      <br />
      {users.filter((u) => u.user_id !== myId).length === 0 && (
        <p className="error">
          No other users in profiles ({users.length} profile(s) total, incl. you). Create a 2nd account
          or backfill missing profiles.
        </p>
      )}
      <button disabled={!to || !content} onClick={send}>Send</button>
      {msg && <p className={msg.startsWith('Sent') ? '' : 'error'}>{msg}</p>}
    </section>
  )
}

function CreateGroup({
  users,
  myId,
  onCreated,
}: {
  users: Profile[]
  myId: string
  onCreated: () => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [msg, setMsg] = useState('')

  async function create() {
    setMsg('')
    try {
      const id = await createGroup(supabase, picked)
      setMsg(`Created ${id}`)
      setPicked([])
      onCreated()
    } catch (e) {
      setMsg(errMsg(e))
    }
  }

  return (
    <section>
      <h2>Create group (create_gc_conversation)</h2>
      {users
        .filter((u) => u.user_id !== myId)
        .map((u) => (
          <label key={u.user_id} style={{ display: 'block' }}>
            <input
              type="checkbox"
              checked={picked.includes(u.user_id)}
              onChange={(e) =>
                setPicked((p) =>
                  e.target.checked ? [...p, u.user_id] : p.filter((x) => x !== u.user_id),
                )
              }
            />{' '}
            {u.nickname}
          </label>
        ))}
      <button onClick={create}>Create group ({picked.length + 1} members incl. you)</button>
      {msg && <p className={msg.startsWith('Created') ? '' : 'error'}>{msg}</p>}
    </section>
  )
}

type ConvView = Conversation & { messages: Message[]; members: Member[] }

function ConversationItem({
  c,
  users,
  myId,
  onChanged,
}: {
  c: ConvView
  users: Profile[]
  myId: string
  onChanged: () => void
}) {
  const [text, setText] = useState('')
  const [addId, setAddId] = useState('')
  const [msg, setMsg] = useState('')
  const nick = (id: string) => users.find((u) => u.user_id === id)?.nickname ?? id
  const isOwner = c.type === 'GC' && c.owner_id === myId
  const memberIds = c.members.map((m) => m.user_id)

  async function run(fn: () => Promise<void>, reload = true) {
    setMsg('')
    try {
      await fn()
      if (reload) onChanged()
    } catch (e) {
      setMsg(errMsg(e))
    }
  }

  async function send() {
    if (!text) return
    // no reload: realtime appends the message
    await run(async () => {
      await sendMessage(supabase, c.id, text)
      setText('')
    }, false)
  }

  return (
    <div className="conv">
      <b>{c.type}</b> <code>{c.id}</code>
      {c.type === 'GC' && <> owner: {c.owner_id ? nick(c.owner_id) : '?'}</>}
      <div>
        <small>members:</small>{' '}
        {c.members.map((m) => (
          <span key={m.user_id} className="member">
            {nick(m.user_id)}
            {isOwner && m.user_id !== myId && (
              <button
                title="remove member"
                onClick={() => run(() => removeGroupMember(supabase, c.id, m.user_id))}
              >
                ×
              </button>
            )}
          </span>
        ))}
      </div>

      {isOwner && (
        <div>
          <select value={addId} onChange={(e) => setAddId(e.target.value)}>
            <option value="">— add member —</option>
            {users
              .filter((u) => !memberIds.includes(u.user_id))
              .map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.nickname}
                </option>
              ))}
          </select>{' '}
          <button
            disabled={!addId}
            onClick={() =>
              run(async () => {
                await addGroupMember(supabase, c.id, addId)
                setAddId('')
              })
            }
          >
            Add
          </button>{' '}
          <button onClick={() => confirm('Delete group?') && run(() => deleteGroup(supabase, c.id))}>
            Delete group
          </button>
        </div>
      )}

      {c.messages.length === 0 ? (
        <p>(no messages)</p>
      ) : (
        <ul>
          {c.messages.map((m) => (
            <li key={m.id}>
              <small>{new Date(m.created_at).toLocaleString()}</small>{' '}
              <b>{nick(m.from_id)}:</b> {m.content}
            </li>
          ))}
        </ul>
      )}

      <input
        placeholder="message…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && send()}
      />{' '}
      <button disabled={!text} onClick={send}>
        Send
      </button>
      {msg && <p className="error">{msg}</p>}
    </div>
  )
}

function Conversations({
  users,
  myId,
  refreshKey,
}: {
  users: Profile[]
  myId: string
  refreshKey: number
}) {
  const [convs, setConvs] = useState<ConvView[]>([])
  const [msg, setMsg] = useState('')
  const [rtStatus, setRtStatus] = useState('connecting…')
  const [rtMembersStatus, setRtMembersStatus] = useState('connecting…')

  const knownIds = useRef(new Set<string>())

  const load = useCallback(async () => {
    setMsg('')
    try {
      const list = await listMyConversations(supabase)
      knownIds.current = new Set(list.map((c) => c.id))
      setConvs(
        await Promise.all(
          list.map(async (c) => ({
            ...c,
            messages: await listMessages(supabase, c.id),
            members: await listMembers(supabase, c.id),
          })),
        ),
      )
    } catch (e) {
      setMsg(errMsg(e))
    }
  }, [])

  // Reload on mount and whenever the parent bumps refreshKey (e.g. group created).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load, refreshKey])

  // Realtime: append new messages, reload when a new conversation appears.
  useEffect(() => {
    return subscribeToMessages(supabase, (m) => {
      if (!knownIds.current.has(m.conversation_id)) {
        load()
        return
      }
      setConvs((prev) =>
        prev.map((c) =>
          c.id === m.conversation_id && !c.messages.some((x) => x.id === m.id)
            ? { ...c, messages: [...c.messages, m] }
            : c,
        ),
      )
    }, (status, err) => setRtStatus(err ? `${status}: ${err.message}` : status))
  }, [load])

  // Realtime: membership changes -> reload. Covers being added to / removed from a
  // group, others being added/removed, and group deletion (cascade).
  useEffect(() => {
    return subscribeToMembers(
      supabase,
      (event, m) => {
        // DELETE events reach everyone (no RLS), so ignore unrelated ones
        if (event === 'DELETE' && m.user_id !== myId && !knownIds.current.has(m.conversation_id)) {
          return
        }
        load()
      },
      (status, err) => setRtMembersStatus(err ? `${status}: ${err.message}` : status),
    )
  }, [load, myId])

  return (
    <section>
      <h2>My conversations + messages (live)</h2>
      <button onClick={load}>Reload</button> realtime messages: <code>{rtStatus}</code>, members:{' '}
      <code>{rtMembersStatus}</code>
      {msg && <p className="error">{msg}</p>}
      {convs.length === 0 && <p>No conversations loaded.</p>}
      {convs.map((c) => (
        <ConversationItem key={c.id} c={c} users={users} myId={myId} onChanged={load} />
      ))}
    </section>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [users, setUsers] = useState<Profile[]>([])
  const [usersErr, setUsersErr] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  async function loadUsers() {
    setUsersErr('')
    try {
      setUsers(await listUsers(supabase))
    } catch (e) {
      setUsersErr(errMsg(e))
    }
  }

  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return
    listUsers(supabase)
      .then(setUsers)
      .catch((e) => setUsersErr(errMsg(e)))
  }, [userId])

  if (!session) return <Auth />

  return (
    <>
      <p>
        Signed in as <b>{session.user.email}</b> (<code>{session.user.id}</code>){' '}
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </p>
      <OnlineList users={users} myId={session.user.id} />
      <Users users={users} onLoad={loadUsers} />
      {usersErr && <p className="error">{usersErr}</p>}
      <SendDm users={users} myId={session.user.id} />
      <CreateGroup
        users={users}
        myId={session.user.id}
        onCreated={() => setRefreshKey((k) => k + 1)}
      />
      <Conversations users={users} myId={session.user.id} refreshKey={refreshKey} />
    </>
  )
}
