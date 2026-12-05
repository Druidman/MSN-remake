import { useState } from "react";
import MSNLogo from "./assets/logo.png"
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import { getCurrentWindow } from '@tauri-apps/api/window';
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

interface User {
  name:string,
  status:string,
}
function UserButton({user, setWindowState}:{user:User, setWindowState:React.Dispatch<React.SetStateAction<string>>}) {
  return (
    <div className="user-div">
      <img src={MSNLogo} width="12px" height="12px"></img>
      <button onClick={()=>{setWindowState("message")}}>{user.name} ({user.status})</button>
    </div>
  )
}
function UserCategory({text, users, setWindowState}:{text:string, users:User[], setWindowState:React.Dispatch<React.SetStateAction<string>>}) {
  const [showing, setShowing] = useState(true);
  return (
    <div>
      <button className="category-button" onClick={()=>{setShowing(!showing)}}>{text}</button>
      {showing ? 
        <div className="category-list-div">
          <ul className="category-list">
            {users.map((user)=>{return <li key={user.name}><UserButton user={user} setWindowState={setWindowState}></UserButton></li>})}
          </ul>
        </div>:<></>}
    </div>
  )
}

function Message({text, sender, user}:{text:string, sender:string, user:string}) {
  return (
    <div className={`message ${sender==user?"green":"gray"}`}>
      <b>{sender}</b> <br />
      {text}
    </div>
  )
}

function App() {
  const [windowState, setWindowState] = useState("home");
  const [user, setUser] = useState(null);
  //const {conv, setConv} = useConv();

  return (
    <div id="container">
      <header data-tauri-drag-region className="tilebar">
        <div><img src={MSNLogo} width="10px" height="10px"></img>MSN Messenger</div>
        <div>
          <button className="top-button" id="titlebar-minimize" onClick={() => appWindow.minimize()}>-</button>
          <button className="top-button" id="titlebar-maximize" onClick={() => appWindow.toggleMaximize()}>[]</button>
          <button className="top-button" id="titlebar-close" onClick={() => appWindow.close()}>X</button>
        </div>
      </header>
      <div id="top-dropdowns">
        <DropDown text="File" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Actions" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Tools" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Help" options={[{"text":"Open", "function":()=>{}}]} underlined={true}></DropDown>
        <DropDown text="Account" options={[{"text":"Log in", "function":()=>{setWindowState("login")}}]} underlined={true}></DropDown>
      </div>
      <main>
        <Window id="main-window">
          <div id="status-pres">
            <img src={MSNLogo} width="30px" height="30px"></img>
            <div id="status-div">
              My Status
            </div>
          </div>
          {windowState == "home" ? 
            <div id="message-part">
              <img src={MSNLogo} id="trans-logo"></img>
              <UserCategory text="Online" users={[{"name":"solen", "status":"online"}]} setWindowState={setWindowState}></UserCategory>
              <UserCategory text="Offline" users={[{"name":"bober", "status":"offline"}]} setWindowState={setWindowState}></UserCategory>
            </div>:windowState == "message" ?
            <div id="message-part">
              <img src={MSNLogo} id="trans-logo"></img>
              <div id="conv">
                <Message text="Idk bro" sender="me" user="fire"></Message>
                <Message text="Idk bro" sender="fire" user="fire"></Message>
              </div>
              <div id="send">
                <input type="text" placeholder="Type your message here" id="message-input"></input>
                <button>-&gt;</button>
              </div>
            </div>:windowState == "login" ?
            <div id="message-part">
              <div id="login-form">
                <img src={MSNLogo} id="trans-logo"></img>
                <input type="text" placeholder="Email"></input>
                <input type="text" placeholder="Password"></input>
                <p></p>
                <button onClick={()=>{}}>Log in</button>
                <button>Sign up</button>
              </div>
            </div>:
            <div>
              <img src={MSNLogo} id="trans-logo"></img>
            </div>}
          <div id="actions">
            <p id="wantto">I want to...</p>
            <IconButton src={MSNLogo} text="Add a Contact" func={()=>{}}></IconButton>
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