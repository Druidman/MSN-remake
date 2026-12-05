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

  useEffect(() => subscribeToOnlineUsers(supabase, myId, setOnline), [myId])

  const sorted = [...users].sort(
    (a, b) => Number(online.includes(b.user_id)) - Number(online.includes(a.user_id)),
  )

  return (
    <section>
      <h2>
        Online / offline ({online.length} online)
      </h2>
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

function Conversations({ users }: { users: Profile[] }) {
  const [convs, setConvs] = useState<(Conversation & { messages: Message[] })[]>([])
  const [msg, setMsg] = useState('')
  const [rtStatus, setRtStatus] = useState('connecting…')
  const nick = (id: string) => users.find((u) => u.user_id === id)?.nickname ?? id

  const knownIds = useRef(new Set<string>())

  const load = useCallback(async () => {
    setMsg('')
    try {
      const list = await listMyConversations(supabase)
      knownIds.current = new Set(list.map((c) => c.id))
      setConvs(
        await Promise.all(
          list.map(async (c) => ({ ...c, messages: await listMessages(supabase, c.id) })),
        ),
      )
    } catch (e) {
      setMsg(errMsg(e))
    }
  }, [])

  // Initial load + realtime: append new messages, reload when a new conversation appears.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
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

  return (
    <section>
      <h2>My conversations + messages (live)</h2>
      <button onClick={load}>Reload</button> realtime: <code>{rtStatus}</code>
      {msg && <p className="error">{msg}</p>}
      {convs.length === 0 && <p>No conversations loaded.</p>}
      {convs.map((c) => (
        <div key={c.id} className="conv">
          <b>{c.type}</b> <code>{c.id}</code>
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
        </div>
      ))}
    </section>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [users, setUsers] = useState<Profile[]>([])
  const [usersErr, setUsersErr] = useState('')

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
      <Conversations users={users} />
    </>
  )
}
