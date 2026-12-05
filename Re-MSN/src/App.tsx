import { useState } from "react";
import MSNLogo from "./assets/logo.jpg"
import { invoke } from "@tauri-apps/api/core";
import "./App.css";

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
function DropDown({text, options} : {text: string, options: Option[]}) {
  const [toggled, setToggled] = useState(false);
  return (
    <div>
      <button className="dropDownToggle" onClick={()=>{setToggled(!toggled)}}>
        {text}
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

function App() {
  //const [greetMsg, setGreetMsg] = useState("");

  return (
    <div id="container">
      <header>
        <div><img src={MSNLogo} width="10px" height="10px"></img>MSN Messenger</div>
        <div>
          <button className="top-button">-</button>
          <button className="top-button">S</button>
          <button className="top-button">X</button>
        </div>
      </header>
      <div id="top-dropdowns">
        <DropDown text="File" options={[{"text":"Open", "function":()=>{}}]}></DropDown>
        <DropDown text="Actions" options={[{"text":"Open", "function":()=>{}}]}></DropDown>
        <DropDown text="Tools" options={[{"text":"Open", "function":()=>{}}]}></DropDown>
        <DropDown text="Help" options={[{"text":"Open", "function":()=>{}}]}></DropDown>
      </div>
      <main>
        <Window id="main-window">
          <div id="status-pres">
            <img src={MSNLogo} width="30px" height="30px"></img>
            <div id="status-div">
              My Status
            </div>
          </div>
          <div id="message-part">
            <img src={MSNLogo} id="trans-logo"></img>
          </div>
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
