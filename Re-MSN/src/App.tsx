import { useState } from "react";
import MSNLogo from "./assets/logo.png"
import PlusSign from "./assets/plus.png"
import MSNLogo2 from "./assets/logo2.png"
import BlueGuy from "./assets/blueguy.png"
import RedGuy from "./assets/redguy.png"
import "./App.css";
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Conversation, Message, ProfileWithStatus, useAuth, useConversation, useConversations, useDm, useDms, useGroup, useGroups, useUser, useUsers } from "./lib/db";
import { useQueryClient } from "@tanstack/react-query";
const appWindow = getCurrentWindow();
await appWindow.setAlwaysOnTop(true);

export const RotateCcwIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"><path d="M3 12a9 9 0 1 0 9-9a9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></g>
  </svg>
);

function Window({id, children}:{id:string, children:React.ReactNode}) {
  return (
    <div className="window" id={id}>{children}</div>
  )
}

interface Option {
  text: string;
  function: ()=>void;
}
function Option({option} : {option: Option}) {
  return (
    <>
    <button className="dropDownButton" onClick={option.function}>
      {option.text}
    </button>
    </>
  )
}
function DropDown({text, options, underlined} : {text: string, options: Option[], underlined:boolean}) {
  const [toggled, setToggled] = useState(false);
  return (
    <div className="dropdownWrapper">
      <button className="dropDownToggle" onClick={()=>{setToggled(!toggled)}}>
        {underlined ? <div className="underlined">{text.slice(0, 1)}</div>:<div>{text.slice(0, 1)}</div>}{text.slice(1, text.length)}
      </button>
      {
        toggled ? <div className="dropDown">{options.map((option)=>{return <Option key={option.text + String(option.function)} option={option}></Option>})}</div> : <></>
      }
    </div>
  )
}

function IconButton({src, text, func}:{src:string, text:string, func:()=>void}) {
  return (
    <div>
      <button onClick={func} className="icoButton">
        <img src={src} width="12px" height="12px"></img>
        {text}
      </button>
    </div>
  )
}

function UserButton({user, setWindowState, setCurrentlyChattingWithUser}:{user: ProfileWithStatus | null, setWindowState:React.Dispatch<React.SetStateAction<string>>, setCurrentlyChattingWithUser:React.Dispatch<React.SetStateAction<ProfileWithStatus | null>>}) {
  return (
    <div className="user-div">
      <img src={user?.status=="online" ? BlueGuy : RedGuy} width="12px" height="12px"></img>
      <button onClick={()=>{setCurrentlyChattingWithUser(user); setWindowState("message")}}>{user?.nickname} ({user?.status})</button>
    </div>
  )
}
function DmRow({conversationId, setWindowState, setCurrentlyChattingWithUser}:{conversationId:string, setWindowState:React.Dispatch<React.SetStateAction<string>>, setCurrentlyChattingWithUser:React.Dispatch<React.SetStateAction<ProfileWithStatus | null>>}) {
  const {user_id} = useDm(conversationId)
  const {profilesWithStatuses} = useUsers()
  const other = profilesWithStatuses?.find((p) => p.user_id === user_id) ?? null
  if (!other) return null
  return <li><UserButton user={other} setWindowState={setWindowState} setCurrentlyChattingWithUser={setCurrentlyChattingWithUser}/></li>
}

function DmCategory({text, conversations, setWindowState, setCurrentlyChattingWithUser}:{text:string, conversations: Conversation[], setWindowState:React.Dispatch<React.SetStateAction<string>>, setCurrentlyChattingWithUser:React.Dispatch<React.SetStateAction<ProfileWithStatus | null>>}) {
  const [showing, setShowing] = useState(true);

  return (
    <div>
      <button className="category-button" onClick={()=>{setShowing(!showing)}}>{text}</button>
      {showing ? 
        <div className="category-list-div">
          <ul className="category-list">
            {conversations && conversations.length > 0 ? conversations.map((c) => <DmRow key={c.id} conversationId={c.id} setWindowState={setWindowState} setCurrentlyChattingWithUser={setCurrentlyChattingWithUser}/>)
  : <li><button onClick={()=>setWindowState('newchat')}>Add new friends</button></li>}
          </ul>
        </div>:<></>}
    </div>
  )
}

function GroupButton({group, setWindowState, setCurrentGroup}:{group:Conversation, setWindowState:React.Dispatch<React.SetStateAction<string>>, setCurrentGroup:React.Dispatch<React.SetStateAction<Conversation | null>>}) {
  return (
    <div className="user-div">
      <img src={MSNLogo} width="12px" height="12px"></img>
      <button onClick={()=>{setCurrentGroup(group); setWindowState("group-message")}}>{group.name}</button>
    </div>
  )
}
function GroupCategory({name, groups, setWindowState, setCurrentGroup}:{name:string, groups: Conversation[], setWindowState:React.Dispatch<React.SetStateAction<string>>, setCurrentGroup:React.Dispatch<React.SetStateAction<Conversation | null>>}) {
  const [showing, setShowing] = useState(true);
  const [newGroupName, setNewGroupName] = useState('')
  const {createGroup} = useGroup()
  return (
    <div>
      <button className="category-button" onClick={()=>{setShowing(!showing)}}>{name}</button>
      {showing ? 
        <div className="category-list-div">
          <ul className="category-list">
            {groups?.map((group)=>{return <li key={group.id}><GroupButton group={group} setWindowState={setWindowState} setCurrentGroup={setCurrentGroup}></GroupButton></li>})}
          </ul>
          <div id="group-creation">
            <input type="text" placeholder="Name of your group..." id="group-input" value={newGroupName} onChange={(e: any) => setNewGroupName(e.target.value)}></input>
            <button onClick={async ()=>{console.log('making'); if (!newGroupName.trim()) return; await createGroup([], newGroupName.trim()); setNewGroupName('')}}>+</button>
          </div>
          
        </div>:<></>}
    </div>
  )
}

function MessageC({message, sender_id}:{message:Message, sender_id:string}) {
  const {profile} = useUser(sender_id)
  return (
    <div className={`message`}>
      <b>{profile?.nickname}:</b> {message.content}
    </div>
  )
}

function MessagingWindow({currentlyChattingWithUser} : {currentlyChattingWithUser: ProfileWithStatus | null}){
  
  const {sendDm, conversationId} = useDms(currentlyChattingWithUser ?? undefined)
  
  const {messages} = useConversation(conversationId)
  
  const [message, setMessage] = useState('')

  const submit = async ()=>{
    if (message == '') return
    if (currentlyChattingWithUser){
      await sendDm(currentlyChattingWithUser.user_id, message)
    }
  setMessage('')
  }
  const onChangeInput = (e: any)=>{

    setMessage(e.target.value)
  }

  const onKeyDown = async (e: any)=>{

    if(e.key == 'Enter'){
      e.preventDefault();
      submit()
    }
    
  }

  return (
    <div id="message-part">
      <img src={MSNLogo} id="trans-logo"></img>
      <div id="conv">
        <p>To: {currentlyChattingWithUser?.nickname}</p>
        <ul className="messagesList">
          {messages?.slice(0).reverse().map((message)=>{return <li key={message.id}><MessageC  message={message} sender_id={message.from_id}/></li>})}
        </ul>
        
      </div>
      <div id="send">
        <input type="text" placeholder="Type your message here" id="message-input" onKeyDown={onKeyDown} value={message} onChange={onChangeInput}></input>
        <button onClick={submit}>-&gt;</button>
      </div>
    </div> 
  )
}

function NewChatWindow({setCurrentlyChattingWithUser, setWindowState}:{setCurrentlyChattingWithUser: React.Dispatch<React.SetStateAction<ProfileWithStatus | null>>, setWindowState: React.Dispatch<React.SetStateAction<string>>}){
  const [nickname, setNickname] = useState('')
  const {profilesWithStatuses} = useUsers()
  const {user} = useAuth()

  return <div id="message-part">
    <div id="new-chat">
      <img src={MSNLogo} id="trans-logo"></img>
      <input type="text" placeholder="Nickname..." value={nickname} onChange={(e)=>{
        setNickname(e.target.value)
      }}></input>
      <div id="profiles-list">
        {profilesWithStatuses?.filter((profile)=>profile.user_id!=user?.id)?.slice(0).sort((x, y) => Number(y.nickname.toLowerCase().endsWith(nickname.toLowerCase())) - Number(x.nickname.toLowerCase().endsWith(nickname.toLowerCase()))).map((user)=>{
          return <UserButton user={user} setWindowState={setWindowState} setCurrentlyChattingWithUser={setCurrentlyChattingWithUser}></UserButton>
        })}
      </div>
    </div>
  </div>
}

function UserManager({user, group}:{user: ProfileWithStatus, group:Conversation | null}) {
  const {addMember, removeMember} = useGroup(group?.id)
  const {profile: myProfile} = useAuth()
  const isOwner = myProfile?.user_id == group?.owner_id
  return (
    <div className="user-man">
      <img src={user.status=="online" ? BlueGuy : RedGuy} width="8px" height="8px"></img> {user.nickname}
      {isOwner ? <button onClick={()=>{addMember(user.user_id)}}>+</button> : null }
      {isOwner ? <button onClick={()=>{removeMember(user.user_id)}}>x</button> : null }
    </div>
  )
}
function MessagingWindowGroups({currentGroup, users} : {currentGroup: Conversation | null, users: ProfileWithStatus[]}){
  
  const conversationId = currentGroup?.id
  const {sendMessage} = useGroup(currentGroup?.id)
  
  const {messages} = useConversation(conversationId)
  
  const [message, setMessage] = useState('')

  const submit = async ()=>{
    if (message == '') return
    if (currentGroup){
      await sendMessage(message)
    }
  setMessage('')
  }
  const onChangeInput = (e: any)=>{
    setMessage(e.target.value)
  }

  const onKeyDown = async (e: any)=>{

    if(e.key == 'Enter'){
      e.preventDefault();
      submit()
    }
    
  }

  return (
    <div id="message-part">
      <img src={MSNLogo} id="trans-logo"></img>
      <div id="side-bar">
        <ul id="side-bar-list">
          {users.map((user)=>{return <li key={user.user_id}><UserManager user={user} group={currentGroup}></UserManager></li>})}
        </ul>
      </div>
      <div id="conv">
        <p>To: {currentGroup?.name}</p>
        <ul className="messagesList">
          {messages?.slice(0).reverse().map((message)=>{return <li key={message.id}><MessageC  message={message} sender_id={message.from_id}/></li>})}
        </ul>
      </div>
      <div id="send">
        <input type="text" placeholder="Type your message here" id="message-input" onKeyDown={onKeyDown} value={message} onChange={onChangeInput}></input>
        <button onClick={submit}>-&gt;</button>
      </div>
    </div> 
  )
}

function App() {
  const queryClient = useQueryClient()
  const [windowState, setWindowState] = useState("home");
  const [currentlyChattingWithUser, setCurrentlyChattingWithUser] = useState<ProfileWithStatus | null>(null);
  const [currentGroup, setCurrentGroup] = useState<Conversation | null>(null)
  const {signUp, signIn, signOut, isAuthenticated, errorSigningIn, errorSigningOut, errorSigningUp, profile} = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  
  const {groups} = useGroups()
  const {conversations} = useConversations()
  const {changeNickname} = useUser(profile?.user_id)
  const [nickname, setNickname] = useState(profile?.nickname)
  const {profilesWithStatuses} = useUsers()
  

  return (
    <div id="container">
      <header data-tauri-drag-region className="tilebar">
        <div><img src={MSNLogo} width="12px" height="12px"></img>&nbsp; MSN Messenger</div>
        <div>
          <button className="top-button" id="titlebar-minimize" onClick={() => appWindow.minimize()}>-</button>
          <button className="top-button" id="titlebar-close" onClick={() => appWindow.close()}>X</button>
        </div>
      </header>
      <div id="top-dropdowns">
        <DropDown text="File" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Actions" options={[{"text":"Menu", "function":()=>{setWindowState("home")}}]} underlined={true}></DropDown>
        <DropDown text="Tools" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Help" options={[{"text":"Minimize", "function":()=>{setWindowState("help")}}]} underlined={true}></DropDown>
        <DropDown text="Account" options={
          isAuthenticated ?
          [{"text":`${profile?.nickname}`, "function":()=>{}}, {"text":`Edit Profile`, "function":()=>{setWindowState("profile-customization")}}, {"text":`Log out`, "function":()=>{signOut()}}]
          :
          [{"text":"Log in", "function":()=>{setWindowState("login")}}]
        } underlined={true}></DropDown>
        <button id="refresh-button" onClick={()=>{
          queryClient.refetchQueries()
        }}><RotateCcwIcon></RotateCcwIcon></button>
      </div>
      
      <main>
        <Window id="main-window">
          <div id="status-pres">
            <img src={MSNLogo} width="30px" height="30px"></img>
            <div id="status-div">
              &nbsp;&nbsp; My Status: <br />
              &nbsp;&nbsp; <b>{profile?.nickname}</b> (Online)
              <div className="colors">
                <div className="orange"></div>
                <div className="blue"></div>
                <div className="green"></div>
              </div>
            </div>
          </div>
          {isAuthenticated ? 
            windowState == "home" ?
              <div id="message-part">
                <img src={MSNLogo} id="trans-logo"></img>
                <DmCategory text="Dms" conversations={conversations?.filter((conv)=>conv.type=='DM') ?? []} setCurrentlyChattingWithUser={setCurrentlyChattingWithUser} setWindowState={setWindowState}/>
                <GroupCategory name="Groups" groups={groups ?? []} setCurrentGroup={setCurrentGroup} setWindowState={setWindowState}/>
              </div>

              : windowState == "message" ?

              <MessagingWindow currentlyChattingWithUser={currentlyChattingWithUser}/>

              : windowState == "group-message" ?

              <MessagingWindowGroups currentGroup={currentGroup} users={profilesWithStatuses ?? []}/>

              : windowState == "help" ?

              <div id="message-part">
                <div id="help-window">
                  <img src={MSNLogo} id="trans-logo"></img>
                  Why the fuck do you even need this, like genuinely, what happened into your life that you're resorting to this.
                  This is a fucking hackaton desktop app, what do you need to visit the Help page for?
                  Go message your friends or something, or your grandma, whatever.
                  You shouldn't be here, this is just here for no fucking reason, no one in their right mind would click on this.
                  You want to know how to minimize the window? seriously? I legit thought you weren't being serious... 
                  It's the same as every. single. other. app. on. your. device.
                  Can't you see it? the small "-" on the top right of your screen? Just fucking click it. That's it.
                  You should reconsider ever getting close to a computer ever again, your sole existence is an insult to humankind.
                </div>
              </div>

              : windowState == "newchat" ?
              
              <NewChatWindow setCurrentlyChattingWithUser={setCurrentlyChattingWithUser} setWindowState={setWindowState}/>
              

              : windowState == "profile-customization" ?

              <div id="message-part">
                <img src={MSNLogo} id="trans-logo"></img>
                <div id="profile-cust">
                  <div>
                    <input value={nickname} onKeyDown={async (e)=>{

                      if (e.key == 'Enter'){
                          e.preventDefault()
                        if (nickname) {await changeNickname({newNickname: nickname})}
                        
                      }
                    }}type="text" placeholder="Enter new nickname..." onChange={e=>setNickname(e.target.value)}></input>
                    <button onClick={async ()=> nickname ? await changeNickname({newNickname: nickname}) : null}>{"->"}</button>
                  </div>
                </div>
                
              </div>

              : windowState == "groups" ?
                
              <div id="message-part">
                <img src={MSNLogo} id="trans-logo"></img>
                <GroupCategory name="Groups" groups={groups ?? []} setCurrentGroup={setCurrentGroup} setWindowState={setWindowState}/>
              </div>

              :
              <div id='message-part'>Not found</div>
            
            : 

            <div id="message-part">
              <div id="login-form">
                <img src={MSNLogo} id="trans-logo"></img>
                <input type="text" placeholder="Email" onChange={e => setEmail(e.target.value)}></input>
                <input type="text" placeholder="Password" onChange={e => setPassword(e.target.value)}></input>
                <p>{errorSigningIn?.message || errorSigningOut?.message || errorSigningUp?.message}</p>
                <button onClick={ async ()=>{ await signIn({email,password})}} disabled={!email || !password}>Log in</button>
                <button disabled={!email || !password} onClick={async ()=>{ await signUp({email,password})}}>Sign up</button>
              </div>
            </div>
           }
          <div id="actions">
            <p id="wantto">I want to...</p>
            <IconButton src={PlusSign} text="Add a Contact" func={()=>{setWindowState("newchat")}}></IconButton>
            <IconButton src={MSNLogo} text="Send an Instant Message" func={()=>{setWindowState("home")}}></IconButton>
            <IconButton src={MSNLogo} text="Group chat" func={()=>{setWindowState("groups")}}></IconButton>
          </div>
        </Window>
      </main>
      <footer>
        <img src={MSNLogo} id="trans-logo-2"></img>
        <div id="footer-div">
          <img src={MSNLogo2} width="90px" id="logo-2"></img><b>Messenger</b>
        </div>
        <div className="colors">
          <div className="orange"></div>
          <div className="blue"></div>
          <div className="green"></div>
        </div>
      </footer>
    </div>
  );
}

export default App;