import {searchConference} from "./conferenceapi.mjs";
import {searchScriptures, lookupVerse} from "./scriptureapi.mjs";

const searchBtn = document.querySelector("#searchBtn");
const lookupBtn = document.querySelector("#lookupBtn");
const searchScriptureBtn = document.querySelector("#searchScriptureBtn");

const conferenceWorkspace = document.querySelector("#conferenceWorkspace");
const scriptureWorkspace = document.querySelector("#scriptureWorkspace");

searchBtn.addEventListener("click", searchConference);
lookupBtn.addEventListener("click", lookupVerse);
searchScriptureBtn.addEventListener("click", searchScriptures);

const conferenceMode = document.querySelector("#conferenceMode");
const scriptureMode = document.querySelector("#scriptureMode");

conferenceMode.addEventListener("click", showConferenceWorkspace);
scriptureMode.addEventListener("click", showScriptureWorkspace);

function showConferenceWorkspace() {

    console.log("Conference Mode");

    conferenceWorkspace.style.display = "block";
    scriptureWorkspace.style.display = "none";

    conferenceMode.classList.add("active-workspace");
    scriptureMode.classList.remove("active-workspace");
}


function showScriptureWorkspace() {

    console.log("Scripture Mode");

    conferenceWorkspace.style.display = "none";
    scriptureWorkspace.style.display = "block";

    scriptureMode.classList.add("active-workspace");
    conferenceMode.classList.remove("active-workspace");
}


conferenceWorkspace.style.display = "none";
scriptureWorkspace.style.display = "none";
  
