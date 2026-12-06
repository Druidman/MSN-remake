import { useState } from "react";
import MSNLogo from "./assets/logo.png"
import PlusSign from "./assets/plus.png"
import MSNLogo2 from "./assets/logo2.png"
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import { getCurrentWindow } from '@tauri-apps/api/window';
const appWindow = getCurrentWindow();
await appWindow.setAlwaysOnTop(true);

function useCurrentOther() {
  const [other, setOther] = useState("N/A");
  
  return {
    other, 
    setOther
  }
}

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
  uid:string,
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
            {users.map((user)=>{return <li key={user.uid}><UserButton user={user} setWindowState={setWindowState}></UserButton></li>})}
          </ul>
        </div>:<></>}
    </div>
  )
}

function Message({text, sender, user}:{text:string, sender:string, user:string}) {
  return (
    <div className={`message`}>
      <b>{sender}:</b> {text}
    </div>
  )
}

function App() {
  const [windowState, setWindowState] = useState("home");
  const [user, setUser] = useState("default");
  //const {conv, setConv} = useConv();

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
              &nbsp;&nbsp; My Status: <br />
              &nbsp;&nbsp; <b>{user}</b> (Online)
              <div className="colors">
                <div className="orange"></div>
                <div className="blue"></div>
                <div className="green"></div>
              </div>
            </div>
          </div>
          {windowState == "home" ? 
            <div id="message-part">
              <img src={MSNLogo} id="trans-logo"></img>
              <UserCategory text="Online" users={[{"name":"solen", "status":"online", "uid":"000"}]} setWindowState={setWindowState}></UserCategory>
              <UserCategory text="Offline" users={[{"name":"bober", "status":"offline", "uid":"001"}]} setWindowState={setWindowState}></UserCategory>
            </div>:windowState == "message" ?
            <div id="message-part">
              <img src={MSNLogo} id="trans-logo"></img>
              <div id="conv">
                <p>To:</p>
                <Message text="Idk bro" sender="Solenraxe" user={user}></Message>
                <Message text="Idk bro" sender="bober" user={user}></Message>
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
            </div>:windowState == "newchat" ?
            <div id="message-part">
              <img src={MSNLogo} id="trans-logo"></img>
            </div>:
            <div id="message-part">
              <img src={MSNLogo} id="trans-logo"></img>
            </div>}
          <div id="actions">
            <p id="wantto">I want to...</p>
            <IconButton src={PlusSign} text="Add a Contact" func={()=>{setWindowState("newchat")}}></IconButton>
            <IconButton src={MSNLogo} text="Send an Instant Message" func={()=>{setWindowState("home")}}></IconButton>
            <IconButton src={MSNLogo} text="Send a Photo" func={()=>{}}></IconButton>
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