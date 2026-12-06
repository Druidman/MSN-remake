import { useState } from "react";
import MSNLogo from "./assets/logo.png"
import PlusSign from "./assets/plus.png"

import "./App.css";
import { getCurrentWindow } from '@tauri-apps/api/window';
import { ProfileWithStatus, useAuth, useConversation, useDms, useUsers } from "./lib/db";
const appWindow = getCurrentWindow();
await appWindow.setAlwaysOnTop(true);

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
    <div>
      <button className="dropDownToggle" onClick={()=>{setToggled(!toggled)}}>
        {underlined ? <div className="underlined">{text.slice(0, 1)}</div>:<div>{text.slice(0, 1)}</div>}{text.slice(1, text.length)}
      </button>
      {
        toggled ? <div className="dropDown">{options.map((option)=>{return <Option option={option}></Option>})}</div> : <></>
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

function UserButton({user, setWindowState, setCurrentlyChattingWithUser}:{user: ProfileWithStatus, setWindowState:React.Dispatch<React.SetStateAction<string>>, setCurrentlyChattingWithUser:React.Dispatch<React.SetStateAction<ProfileWithStatus | null>>}) {
  return (
    <div className="user-div">
      <img src={MSNLogo} width="12px" height="12px"></img>
      <button onClick={()=>{setCurrentlyChattingWithUser(user); setWindowState("message")}}>{user.nickname} ({user.status})</button>
    </div>
  )
}
function UserCategory({text, users, setWindowState, setCurrentlyChattingWithUser}:{text:string, users: ProfileWithStatus[], setWindowState:React.Dispatch<React.SetStateAction<string>>, setCurrentlyChattingWithUser:React.Dispatch<React.SetStateAction<ProfileWithStatus | null>>}) {
  const [showing, setShowing] = useState(true);
  return (
    <div>
      <button className="category-button" onClick={()=>{setShowing(!showing)}}>{text}</button>
      {showing ? 
        <div className="category-list-div">
          <ul className="category-list">
            {users?.map((user)=>{return <li key={user.nickname}><UserButton user={user} setWindowState={setWindowState} setCurrentlyChattingWithUser={setCurrentlyChattingWithUser}></UserButton></li>})}
          </ul>
        </div>:<></>}
    </div>
  )
}

function Message({text, sender}:{text:string, sender:string}) {
  return (
    <div className={`message`}>
      <b>{sender}:</b> {text}
    </div>
  )
}

function MessagingWindow({currentlyChattingWithUser} : {currentlyChattingWithUser: ProfileWithStatus | null}){
  
  const {sendDm, conversationId} = useDms(currentlyChattingWithUser ?? undefined)
  const {messages} = useConversation(conversationId)
  const {profile} = useAuth()
  const [message, setMessage] = useState('')
  return (
    <div id="message-part">
      <img src={MSNLogo} id="trans-logo"></img>
      <div id="conv">
        <p>To: {currentlyChattingWithUser?.nickname}</p>
        <li className="messagesList">
          {messages?.map((message)=>{return <ul key={message.id}><Message  text={message.content} sender={message.from_id == currentlyChattingWithUser?.user_id ? currentlyChattingWithUser.nickname : profile?.nickname ?? 'unknown'}/></ul>})}
        </li>
        
      </div>
      <div id="send">
        <input type="text" placeholder="Type your message here" id="message-input" onChange={e => setMessage(e.target.value)}></input>
        <button onClick={async ()=> {
          if (currentlyChattingWithUser){
            await sendDm(currentlyChattingWithUser.user_id, message)
          }
        }}>-&gt;</button>
      </div>
    </div> 
  )
}

function App() {
  const [windowState, setWindowState] = useState("home");
  const [currentlyChattingWithUser, setCurrentlyChattingWithUser] = useState<ProfileWithStatus | null>(null);
  
  const {signUp, signIn, signOut, isAuthenticated, errorSigningIn, errorSigningOut, errorSigningUp, profile} = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const {profilesWithStatuses} = useUsers()
  //const {conv, setConv} = useConv();

  return (
    <div id="container">
      <header data-tauri-drag-region className="tilebar">
        <div><img src={MSNLogo} width="10px" height="10px"></img>MSN Messenger</div>
        <div>
          <button className="top-button" id="titlebar-minimize" onClick={() => appWindow.minimize()}>-</button>
          <button className="top-button" id="titlebar-close" onClick={() => appWindow.close()}>X</button>
        </div>
      </header>
      <div id="top-dropdowns">
        <DropDown text="File" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Actions" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Tools" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Help" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Account" options={
          isAuthenticated ?
          [{"text":`Hello ${profile?.nickname}`, "function":()=>{}}, {"text":`Log out...`, "function":()=>{signOut()}}]
          :
          [{"text":"Log in", "function":()=>{setWindowState("login")}}]
        } underlined={true}></DropDown>
      </div>
      
      <main>
        <Window id="main-window">
          <div id="status-pres">
            <img src={MSNLogo} width="30px" height="30px"></img>
            <div id="status-div">
              My Status
            </div>
          </div>
          {isAuthenticated ? 
            windowState == "home" ?
              <div id="message-part">
                <img src={MSNLogo} id="trans-logo"></img>
                <UserCategory text="Regular" users={profilesWithStatuses?.filter((profile2)=>profile2.user_id!=profile?.user_id) ?? []} setCurrentlyChattingWithUser={setCurrentlyChattingWithUser} setWindowState={setWindowState}></UserCategory>
                {/* <UserCategory text="Online" users={[{"name":"solen", "status":"online"}]} setWindowState={setWindowState}></UserCategory>
                <UserCategory text="Offline" users={[{"name":"bober", "status":"offline"}]} setWindowState={setWindowState}></UserCategory> */}
              </div>

              : windowState == "message" ?

              <MessagingWindow currentlyChattingWithUser={currentlyChattingWithUser}/>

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
            <IconButton src={PlusSign} text="Add a Contact" func={()=>{}}></IconButton>
            <IconButton src={MSNLogo} text="Send an Instant Message" func={()=>{}}></IconButton>
            <IconButton src={MSNLogo} text="Send a Photo" func={()=>{}}></IconButton>
          </div>
        </Window>
      </main>
      <footer>
        msn messenger
      </footer>
    </div>
  );
}

export default App;