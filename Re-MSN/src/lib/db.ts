
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'


export type Profile = {
  user_id: string
  nickname: string
  description: string | null
}
export type ProfileWithStatus = Profile & {status: string}
export type Group = {
  group_id: string
  name: string
}
export type Conversation = {
  id: string
  owner_id: string | null
  type: 'DM' | 'GC'
  name: string | null
}

export type Message = {
  id: string
  conversation_id: string
  from_id: string
  content: string
  created_at: string
}

export type Member = {
  conversation_id: string
  user_id: string
  created_at: string
}

export function useAuth() {

  const {
    data,
    isFetching,
    error,
    refetch
  } = useQuery({
    queryKey: ['user'],
    queryFn: async () => {

      return (await supabase.auth.getUser())?.data.user ?? null


    },
    staleTime: 60_000

  })

  const {profile} = useUser(data?.id)

  const {
    mutateAsync: signOut,
    error: errorSigningOut
  } = useMutation({
    mutationFn: async () => { await supabase.auth.signOut() },
    onSuccess: async () => {
      await refetch()
    }
  })

  const {
    mutateAsync: signIn,
    error: errorSigningIn
  } = useMutation({
    mutationFn: async ({ email, password }: { email: string, password: string }) => {
   
      return await supabase.auth.signInWithPassword({ email, password })

    },
    onSuccess: async () => {
      await refetch()
    }
  })

  const {
    mutateAsync: signUp,
    error: errorSigningUp,
  } = useMutation({
    mutationFn: async ({ email, password }: { email: string, password: string }) => { await supabase.auth.signUp({ email, password }) },
    onSuccess: async () => {
      await refetch()
    }
  })


  return {
    user: data,
    isFetching: isFetching,
    error: error,
    isAuthenticated: !!data,
    signOut,
    signIn,
    signUp,
    errorSigningIn,
    errorSigningOut,
    errorSigningUp,
    profile
  }
}

export function useUser(user_id?: string) {
  const {
    data: user,
    error,
    isFetching,
    refetch

  } = useQuery({
    queryKey: ['users', user_id!],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select("*")
        .eq('user_id', user_id)
        .maybeSingle()

      if (error) throw error
      
      return data as Profile
    },
    enabled: !!user_id
  })

  const {
    mutateAsync: changeNickname,
  } = useMutation({
    mutationFn: async ({newNickname}:{newNickname: string})=>{
      const {error} = await supabase.from('profiles').update({'nickname': newNickname}).eq('user_id', user_id)
      if (error) throw error

    }, 
    onSuccess: async ()=>{
      await refetch()
    }

  })

  
  return {
    profile: user,
    isFetching,
    error,
    changeNickname
  }
}

export function useUsers() {
  const [onlineIds, setIds] = useState<Set<string>>(new Set())
  const queryClient = useQueryClient()
  const {
    data: users,
    error,
    isFetching

  } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select("*")

      if (error) throw error

      data.forEach((profile: Profile) => {
        queryClient.setQueryData(['users', profile.user_id], profile)
      })
      
      return data as Profile[]
    }
  })
  const {user} = useAuth()

  const {subscribeToOnlineUsers} = useRealtime()


  useEffect(()=>{
    
    if (!user?.id){
      return;
    }
    
    return subscribeToOnlineUsers(user.id, (ids: string[])=>{
   
      const idsSet = new Set(ids)
      
      setIds(idsSet)
      
    })
      
  },[user?.id])
  return {
    users,
    isFetching,
    error,
    profilesWithStatuses: users?.map((user)=>({
      ...user,
      status: onlineIds.has(user.user_id) ? "online" : "offline"
    }))
  }
}
export function useDm(conversation_id?: string){
  const {profile} = useAuth()

  const {
    data: user_id
  } = useQuery({
    queryKey: ['dms', profile?.user_id, conversation_id],
    queryFn: async ()=>{
      const {data, error} = await supabase.rpc("get_user_id_from_dm", {p_conversation_id: conversation_id})

      if (error) throw error
      
      
      return data
    },
    enabled: !!profile?.user_id && !!conversation_id
  })

  return {user_id}

}

export function useDms(dmWithUserProfile?: Profile) {
  const {user} = useAuth()
  const {
    data: conversationId
  } = useQuery({
    queryKey: ['dms', user?.id, dmWithUserProfile?.user_id],
    queryFn: async ()=>{
      const {data, error} = await supabase.rpc("get_dm_conversation_id", {p_user_id: dmWithUserProfile?.user_id})

      if (error) throw error
      
      
      return data
    },
    enabled: !!user?.id && !!dmWithUserProfile?.user_id
  })

  const sendDm = async (
    toId: string,
    content: string,
  ) => {
    const { error } = await supabase.rpc('send_dm', { content, to_id: toId })
    if (error) throw error
  }


  return {
    sendDm,
    conversationId
  }
}


export function useConversation(conversation_id?: string) {
  const [realtimeMessages, setRealtimeMessages] = useState<Message[]>([])
  const {
    data: conversation,
    isFetching,
    error
  } = useQuery({
    queryKey: ['conversations', conversation_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select('id, owner_id, type, name')
        .eq('id', conversation_id)
        .maybeSingle()
      if (error) throw error



      return data as Conversation ?? null
    },
    enabled: !!conversation_id
  })

  const {
    data: messages,
    isFetching: isFetchingMessages,
    error: messagesError
  } = useQuery({
    queryKey: ['conversations', conversation_id, 'messages'],
    enabled: !!conversation_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('id, conversation_id, from_id, content, created_at')
        .eq('conversation_id', conversation_id)
        .order('created_at',{ascending: true})

      if (error) throw error
      // through this time so since after fetch completed and data was going to us realtime could have received smth so we do dedup instead of 
      // simple wipe of realtime
      
      const messagesSet = new Set(data)

      // realtimeMessages.forEach((message)=>{
      //   if (!messagesSet.has(message)){
          
      //     data.push(message)
      //     // we can do that because we know that realtime cannot have duplicates
      //   }
      // })
      // after adding could have missed ones we wipe
      setRealtimeMessages([])
      
      return data as Message[]
    },
    staleTime: 15_000
  })

  

  const {subscribeToMessages} = useRealtime()

  useEffect(()=>{
    return subscribeToMessages((message: Message)=>{
      
      setRealtimeMessages(realtimeMessages=>[...realtimeMessages, message])
    })
  }, [])

  return {
    isFetching,
    error,
    conversation,
    messages: [...(messages ?? []), ...realtimeMessages ],
    isFetchingMessages,
    messagesError
  }

}


export function useConversations() {
  const queryClient = useQueryClient()

  const {
    data,
    isFetching,
    error
  } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select('id, owner_id, type, name')
      if (error) throw error

      data.forEach((conversation: Conversation) => {
        queryClient.setQueryData(['conversations', conversation.id], conversation)
      })

      return data as Conversation[]
    }
  })
  return {
    isFetching,
    error,
    conversations: data
  }

}

const ONLINE_TOPIC = 'online-users'

let onlineRemoval: Promise<unknown> = Promise.resolve()

export function useRealtime() {
  const subscribeToMessages = (
    onInsert: (message: Message) => void,
    onStatus?: (status: string, err?: Error) => void,
  ) => {
    let channel: ReturnType<SupabaseClient['channel']> | null = null
    let cancelled = false

      ; (async () => {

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

  const subscribeToMembers = (
    onChange: (event: 'INSERT' | 'DELETE', member: Pick<Member, 'conversation_id' | 'user_id'>) => void,
    onStatus?: (status: string, err?: Error) => void,
  ) => {
    let channel: ReturnType<SupabaseClient['channel']> | null = null
    let cancelled = false;

    (async () => {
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

  const subscribeToOnlineUsers = (
    myUserId: string,
    onChange: (onlineUserIds: string[]) => void,
  ) => {
    let channel: ReturnType<SupabaseClient['channel']> | null = null
    let cancelled = false

      ; (async () => {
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


  return {
    subscribeToMembers,
    subscribeToMessages,
    subscribeToOnlineUsers
  }
}






// group id is the same as the conversation id xD
export function useGroup(group_id?: string) {
  const queryClient = useQueryClient()

  const createGroup = async (memberIds: string[], name: string) => {
    const { data: conversationId, error } = await supabase.rpc('create_gc_conversation', {p_group_name: name})

    if (error) throw error

    if (memberIds.length > 0) {
      const { error: mErr } = await supabase
        .from('conversation_members')
        .insert(memberIds.map((user_id) => ({ conversation_id: conversationId, user_id })))
      if (mErr) throw mErr
    }
    await queryClient.refetchQueries({queryKey: ['groups']})
    
    return conversationId as string
  }
  const addMember = async (userId: string) => {
    const { error } = await supabase
      .from('conversation_members')
      .insert({ conversation_id: group_id, user_id: userId })
    if (error) throw error
  }
  const removeMember = async (userId: string) => {
    const { error } = await supabase
      .from('conversation_members')
      .delete()
      .eq('conversation_id', group_id)
      .eq('user_id', userId)
    if (error) throw error
  }

  const deleteGroup = async () => {
    const { error } = await supabase.from('conversations').delete().eq('id', group_id)
    if (error) throw error
  }

  const listMembers = async () => {
    const { data, error } = await supabase
      .from('conversation_members')
      .select('conversation_id, user_id, created_at')
      .eq('conversation_id', group_id)
    if (error) throw error
    return data
  }

  const sendMessage = async (content: string) => {
    const { error } = await supabase
      .from('messages')
      .insert({ conversation_id: group_id, content })
    if (error) throw error
  }

  return {
    sendMessage,
    listMembers,
    createGroup,
    addMember,
    removeMember,
    deleteGroup
  }
}


export function useGroups() {
  const queryClient = useQueryClient()

  const {
    data,
    isFetching,
    error
  } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select('id, owner_id, type, name')
        .eq('type', 'GC')
      if (error) throw error

      data.forEach((conversation: Conversation) => {
        queryClient.setQueryData(['conversations', conversation.id], conversation)
      })
      
      return data as Conversation[]
    }
  })

  return {
    isFetching,
    error,
    groups: data
  }

}


