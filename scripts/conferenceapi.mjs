const searchInput = document.querySelector("#searchInput");

const conferenceYear = document.querySelector("#conferenceYear");
const conferenceMonth = document.querySelector("#conferenceMonth");
const analyzeConferenceButton = document.querySelector("#analyzeConference");
const conferenceExplorerResults = document.querySelector("#conferenceExplorerResults");
const conferenceExplorerReading = document.querySelector("#conferenceExplorerReading");

const conferenceResults = document.querySelector("#conferenceResults");
const speakerAnalytics = document.querySelector("#speakerResults");
const decadeAnalytics = document.querySelector("#yearResults");

const insightResults = document.querySelector("#insightResults");
const loadingStatus = document.querySelector("#loadingStatus");

const activeConferenceFilter = document.querySelector("#activeConferenceFilter");
const resultsSummary = document.querySelector("#resultsSummary");

const studyCompanion = document.querySelector("#studyCompanion");
const studyCompanionReading = document.querySelector("#studyCompanionReading");
const conferenceCompanion = document.querySelector("#conferenceCompanion");

const paginationControls = document.querySelector("#paginationControls");

const talkCache = {};

let currentTalkList = [];
let currentDisplayedTalks = [];

let currentPage = 1;
const resultsPerPage = 25;

for (
  let year = new Date().getFullYear();
  year >= 1971;
  year--
) {

  conferenceYear.innerHTML += `
    <option value="${year}">
      ${year}
    </option>
  `;

}

analyzeConferenceButton
  ?.addEventListener(
    "click",
    analyzeConference
);
  
// ============================
// Conference Explorer
// ============================

async function analyzeConference() {

  conferenceResults.innerHTML = "";
  speakerAnalytics.innerHTML = "";
  decadeAnalytics.innerHTML = "";
  insightResults.innerHTML = "";
  studyCompanion.innerHTML = "";
  studyCompanionReading.innerHTML = "";
  conferenceCompanion.innerHTML = "";
  activeConferenceFilter.innerHTML = "";
  resultsSummary.innerHTML = "";
  paginationControls.innerHTML = "";

  loadingStatus.innerHTML = `
  <div class="loading-card">
    <div class="spinner"></div>
    <h3>Analyzing Conference...</h3>
    <p>Loading talks and conference insights.</p>
  </div>
`;

  const conferenceId = `${conferenceYear.value}-${conferenceMonth.value}`;

  const response =
    await fetch(
      `https://openscriptureapi.org/api/conference/v1/lds/en/conference/${conferenceId}?include_talks=true`
    );

  const conference = await response.json();

  const conferenceTalks = conference.sessions.flatMap(session => session.talks);
  const fullTalks = [];

  for (const talk of conferenceTalks) {

    const response =
      await fetch(
        `https://openscriptureapi.org/api/conference/v1/lds/en/talk/${talk._id}`
      );
    
    if (!response.ok) {

      console.warn(
        "Skipping conference asset:",
        talk._id
      );

      continue;
    }
    
    const fullTalk = await response.json();

    fullTalks.push(fullTalk);
  }

  const excludedPresidentTitles = [
    "Introduction",
    "Sustaining of General Authorities, Area Seventies, and General Officers"
  ];

  const presidentRoles = [
    "President of the Church",
    "President of The Church of Jesus Christ of Latter-day Saints"
  ];

  let presidentTalks =
    fullTalks.filter(
      talk =>
        presidentRoles.includes(
          talk.role
        )
    );

  // October 2025 occurred during the
  // transition between Church presidents.
  // Fall back to Dallin H. Oaks when no
  // President of the Church is present.

  if (
    presidentTalks.length === 0 &&
    conference._id === "2025-10"
  ) {

    presidentTalks =
      fullTalks.filter(
        talk =>
          talk.speaker === "Dallin H. Oaks"
      );
  }

  presidentTalks =
    presidentTalks.filter(
      talk =>
        !excludedPresidentTitles.includes(
          talk.title
        )
    );

  const wordCounts = {};

  fullTalks.forEach(talk => {

    talk.content.paragraphs.forEach(
      paragraph => {

        const words =
          paragraph.text
            .toLowerCase()
            .replace(
              /[^a-z\s]/g,
              ""
            )
            .split(/\s+/);

        words.forEach(word => {

          if (
            word.length < 4 ||
            stopWords.has(word)
          ) {
            return;
          }

          const normalizedWord =
            normalizationMap[word] || word;

          wordCounts[normalizedWord] =
            (wordCounts[normalizedWord] || 0) + 1;
        });
      }
    );
  });

  const topThemes =
    Object.entries(wordCounts)
      .sort(
        (a, b) =>
          b[1] - a[1]
      )
      .slice(0, 10);
  
  const primaryThemes =
    topThemes
      .slice(0, 5)
      .map(
        ([word]) => word
    );
  
  const recommendedTalks =
    fullTalks
      .map(talk => {

        const text =
          talk.content.paragraphs
            .map(
              paragraph =>
                paragraph.text.toLowerCase()
            )
            .join(" ");

        let score = 0;

        primaryThemes.forEach(
          theme => {

            score +=
              text.split(theme).length - 1;
          }
        );

        return {talkId: talk._id, title: talk.title, speaker: talk.speaker, score};
      })

      .sort(
        (a, b) =>
          b.score - a.score
      )
      .slice(0, 3);

  const insightThemes =
    topThemes
      .slice(0, 4)
      .map(
        ([word]) =>
          formatTheme(word)
      );

  const conferenceInsight =
    insightThemes.length > 1
      ? `${insightThemes.slice(0, -1).join(", ")} and ${insightThemes.at(-1)}`
      : insightThemes[0];

  const speakerCount = new Set(conferenceTalks.map(talk => talk.speaker)).size;

  conferenceExplorerResults.innerHTML = `
  <div class="conference-companion-card">
    <h3>${conference.title}</h3>
    <div class="insight-metrics">
    <div class="metric-card">
        <div class="metric-number">${conferenceTalks.length}</div>
        <div class="metric-label">Talks</div>
    </div>
    <div class="metric-card">
        <div class="metric-number">${conference.sessions.length}</div>
        <div class="metric-label">Sessions</div>
    </div>
    <div class="metric-card">
        <div class="metric-number">${speakerCount}</div>
        <div class="metric-label">Speakers</div>
    </div>
</div>

      <div class="conference-insight">
        <h4>Conference Insights</h4>
        <p>The strongest recurring themes in the ${conference.title} were ${conferenceInsight}.</p>

          <div class="theme-list">
            ${topThemes.map(([word, count]) => `
            <span class="theme-tag">
            ${formatTheme(word)}
          (${count})</span>`).join("")}
          </div>

          <div class="recommendation-card">
          <h4>Messages from the President</h4>

          ${presidentTalks.map(talk => `<p class="recommended-talk" data-id="${talk._id}">${talk.title}</p>
          <span>${talk.speaker}</span>`).join("")}
          </div>

          <div class="recommendation-card">
          <h4>Recommended Talks</h4>
          ${recommendedTalks.map(talk => `
            <p class="recommended-talk" data-id="${talk.talkId}">${talk.title}</p>
          <span>${talk.speaker} · Conference Relevance Score: ${talk.score}</span>`).join("")}
          </div>
      </div>

      <h4>Sessions</h4>
      <ul>
        ${conference.sessions
      .map(
        session =>
          `<li>
                ${session.name}
                (${session.talks.length} talks)
              </li>`
      )
      .join("")}
      </ul>
  </div>`;

  loadingStatus.innerHTML = "";

  document.querySelectorAll(".recommended-talk").forEach(item => {

      item.addEventListener(
        "click",
        async () => {

          const talkId = item.dataset.id;

          let fullTalk;

          if (talkCache[talkId]) {

            fullTalk = talkCache[talkId];
          }
          else {
            const response = await fetch(
                `https://openscriptureapi.org/api/conference/v1/lds/en/talk/${talkId}`
              );

            fullTalk = await response.json();

            talkCache[talkId] = fullTalk;
          }

          conferenceExplorerReading.innerHTML = `
          <div class="companion-reading-card">

          <div class="reading-header">

          <h3>Conference Reading</h3>

          <button id="clearExplorerReading" class="clear-reading">Clear Reading</button>
          </div>

            <h4>${fullTalk.content.title}</h4>
            <p><strong>${fullTalk.content.speaker}</strong></p>

            ${fullTalk.content.paragraphs
              .map(
                paragraph =>
                  `<p>${paragraph.text}</p>`
              )
              .join("")}
          </div>
        `;
          
          document
            .querySelector("#clearExplorerReading")
            ?.addEventListener(
              "click",
              () => {
                conferenceExplorerReading.innerHTML = "";
              }
          );
        }
      );      
    });  
}

function sortTalks(talks) {

  const sortOption = document.querySelector("#sortOption").value;

  const sorted = [...talks];

  if (sortOption === "relevance") {

    sorted.sort((a, b) => {

      const matchDifference = b.matches.length - a.matches.length;

      if (matchDifference !== 0) {
        return matchDifference;
      }
      if (b.year !== a.year) {
        return b.year - a.year;
      }
      return b.month - a.month;
    });
  }

  else {
    sorted.sort((a, b) => {
      if (b.year !== a.year) {
        return b.year - a.year;
      }
      return b.month - a.month;
    });
  }

  return sorted;

}

searchInput.value = localStorage.getItem("lastConferenceSearch") || "";

document
  .querySelector("#sortOption")
  .addEventListener(
    "change",
    () => {
      currentPage = 1;
      renderConferenceResults(sortTalks(currentDisplayedTalks));
    }
  );

// ============================
// Conference Result Summary
// ============================

function renderResultsSummary(talks) {

  const sortOption = document.querySelector("#sortOption").value;

  const activeFilter =
    activeConferenceFilter.textContent
      .replace("Showing:", "")
      .replace("Clear Filter", "")
      .trim()
    || "All Results";

  const sortLabel =
    sortOption === "relevance"
      ? "Most Relevant"
      : "Most Recent";

  const speakerCount =
    new Set(
      talks.map(
        talk => talk.speaker
      )
    ).size;

  resultsSummary.innerHTML = `
      <div class="summary-card">
        <div class="summary-metric summary-filter">
          <span class="summary-number">${activeFilter}</span>
          <span class="summary-label">Active Filter</span>
        </div>
  
        <div class="summary-metric">
          <span class="summary-number">${Math.min(talks.length, 25)}</span>
          <span class="summary-label">Showing</span>
        </div>
        <div class="summary-metric">
        <span class="summary-number"> ${speakerCount}</span>
        <span class="summary-label">Speakers</span>
      </div>
        <div class="summary-metric">
          <span class="summary-number"> ${sortLabel}</span>
          <span class="summary-label">
            Sorted By
          </span>
        </div>
      </div>
    `;
}

// ============================
// Conference Result Rendering
// ============================

function renderConferenceResults(talks) {

  const totalPages =
    Math.ceil(
      talks.length /
      resultsPerPage
    );
  
  currentDisplayedTalks = talks;
  renderResultsSummary(talks);
  conferenceResults.innerHTML = "";

    const startIndex =
      (currentPage - 1) * resultsPerPage;

    const endIndex =
      startIndex + resultsPerPage;

    talks
      .slice(startIndex, endIndex)
      .forEach(talk => {
    
      const conferenceDate =
        talk.month === 4
          ? `April ${talk.year}`
          : talk.month === 10
            ? `October ${talk.year}`
            : `${talk.month}/${talk.year}`;

      conferenceResults.innerHTML += `
          <div class="conference-card">
        
            <h4>${talk.title}</h4>
        
            <p class="conference-meta">
            <span class="speaker-link"
            data-speaker="${talk.speaker}">${talk.speaker}</span> •
            ${talk.session} •

            <span class="conference-link"
            data-year="${talk.year}"
            data-month="${talk.month}">
            ${conferenceDate}</span></p>
        
            <button
              class="match-toggle"
              data-count="${talk.matches.length}">
        
              ▼ Show ${talk.matches.length} Match(es)
            </button>

            <div class="match-list" hidden>
              ${talk.matches.map(match => `
                <div class="match-entry">
                <strong>Paragraph ${match.paragraph}</strong>
                <p>${match.text}</p>
                </div>
            `).join("")}
            </div>

            <button class="full-talk-toggle"
            data-id="${talk.talkId}">
            ▼ View Full Talk
            </button>
            <div class="full-talk-content" hidden></div>
        `;
      });
  
  if (totalPages > 1) {
    paginationControls.innerHTML = `
      <button
        id="previousPage"
        ${currentPage === 1 ? "disabled" : ""}>
        Previous
      </button>
    
      <span>
        Page ${currentPage}
        of ${totalPages}
      </span>
    
      <button
        id="nextPage"
        ${currentPage === totalPages
        ? "disabled"
        : ""}>
        Next
      </button>
    `;
  }

  else {
    paginationControls.innerHTML = "";
  }
  
  document
    .querySelector("#previousPage")
    ?.addEventListener(
      "click",
      () => {

        currentPage =
          Math.min(
            totalPages,
            currentPage + 1
          );

        renderConferenceResults(
          currentDisplayedTalks
        );

      }
    );

  document
    .querySelector("#nextPage")
    ?.addEventListener(
      "click",
      () => {

        currentPage =
          Math.min(
            totalPages,
            currentPage + 1
          );

        renderConferenceResults(
          currentDisplayedTalks
        );

      }
    );

  document.querySelectorAll(".match-toggle").forEach(button => {

    button.addEventListener(
      "click",
      () => {
        const matchList =
          button.nextElementSibling;

        matchList.hidden =
          !matchList.hidden;

        button.classList.toggle("toggle-open", !matchList.hidden);

        button.textContent =
          matchList.hidden
            ? `▼ Show ${button.dataset.count} Match(es)`
            : `▲ Hide ${button.dataset.count} Match(es)`;
      }
    );
  });

  document
    .querySelectorAll(".full-talk-toggle")
    .forEach(button => {
      button.addEventListener(
        "click",
        async () => {

          const talkId = button.dataset.id;
          let fullTalk;
          const fullTalkContainer = button.nextElementSibling;

          if (fullTalkContainer.innerHTML.trim()) {

            fullTalkContainer.hidden = !fullTalkContainer.hidden;

            button.classList.toggle(
              "toggle-open",
              !fullTalkContainer.hidden
            );

            button.textContent =
              fullTalkContainer.hidden
                ? "▼ View Full Talk"
                : "▲ Hide Full Talk";

            return;
          }

          if (talkCache[talkId]) {
            fullTalk = talkCache[talkId];
          }
          else {
            const response =
              await fetch(`https://openscriptureapi.org/api/conference/v1/lds/en/talk/${talkId}`);

            fullTalk = await response.json();
            talkCache[talkId] = fullTalk;
          }

          fullTalkContainer.innerHTML = `

            <div class="full-talk-view">
              <h4>${fullTalk.title}</h4>  
              <p><strong>${fullTalk.speaker}</strong></p>
              <p>${fullTalk.role || ""}</p>
          
              ${fullTalk.content.paragraphs
              .map(paragraph => `
                  <p>${paragraph.text}</p>
                `)
              .join("")}
            </div>
          `;

          fullTalkContainer.hidden = false;

          button.classList.add("toggle-open");

          button.textContent =
            fullTalkContainer.hidden
              ? "▼ View Full Talk"
              : "▲ Hide Full Talk";

        }
      );

    });

  document
    .querySelectorAll(".speaker-link")
    .forEach(item => {

      item.addEventListener(
        "click",
        () => {

          const speaker =
            item.dataset.speaker;

          activeConferenceFilter.innerHTML = `
            <p class="active-filter">
              Showing:
              <strong>${speaker}</strong>
  
              <button id="clearConferenceFilter">
                Clear Filter
              </button>
            </p>
          `;

          const filteredTalks =
            currentTalkList
              .filter(
                talk =>
                  talk.speaker === speaker
              )

          currentPage = 1;
          renderConferenceResults(sortTalks(filteredTalks));
          renderInsights(filteredTalks, speaker);
          renderStudyCompanion(filteredTalks);

          document
            .querySelector("#clearConferenceFilter")
            ?.addEventListener(
              "click",
              () => {

                activeConferenceFilter.innerHTML = "";
                insightResults.innerHTML = "";
                currentPage = 1;
                renderConferenceResults(sortTalks(currentTalkList));
              }
            );
        }
      );
    });

  document
    .querySelectorAll(".conference-link")
    .forEach(item => {

      item.addEventListener(
        "click",
        () => {

          const year =
            Number(item.dataset.year);

          const month =
            Number(item.dataset.month);

          const conferenceDate =
            month === 4
              ? `April ${year}`
              : `October ${year}`;

          activeConferenceFilter.innerHTML = `
            <p class="active-filter">
              Showing:
              <strong>${conferenceDate}</strong>
  
              <button id="clearConferenceFilter">
                Clear Filter
              </button>
            </p>
          `;

          const filteredTalks =
            currentTalkList.filter(
              talk =>
                talk.year === year &&
                talk.month === month
            );

          currentPage = 1;
          renderConferenceResults(sortTalks(filteredTalks));
          renderInsights(filteredTalks, conferenceDate);
          renderStudyCompanion(filteredTalks);
          renderConferenceCompanion(filteredTalks, conferenceDate, searchInput.value.trim());

          document
            .querySelector("#clearConferenceFilter")
            ?.addEventListener(
              "click",
              () => {

                activeConferenceFilter.innerHTML = "";
                insightResults.innerHTML = "";
                currentPage = 1;
                renderConferenceResults(sortTalks(currentTalkList));
              }
            );
        }
      );
    });
}

// ============================
// Theme Processing
// ============================

const stopWords = new Set([
  "the",
  "and",
  "that",
  "with",
  "have",
  "will",
  "this",
  "from",
  "they",
  "their",
  "them",
  "into",
  "your",
  "you",
  "for",
  "our",
  "are",
  "was",
  "were",
  "his",
  "her",
  "she",
  "him",
  "has",
  "had",
  "not",
  "but",
  "all",
  "can",
  "through",
  "there",
  "what",
  "when",
  "where",
  "which",
  "would",
  "could",
  "should",
  "about",
  "said",
  "know",
  "then",
  "than",
  "life",
  "those",
  "people",
  "church",
  "gospel",
  "father",
  "heavenly",
  "savior",
  "today",
  "many",
  "every",
  "upon",
  "unto",
  "been",
  "more",
  "such",
  "much",
  "very",
  "upon",
  "unto",
  "their",
  "these",
  "those",
  "great",
  "many",
  "every",
  "might",
  "shall",
  "also",
  "often",
  "because",
  "each",
  "down",
  "things",
  "even",
  "never",
  "young",
  "just",
  "come",
  "some",
  "lives",
  "only",
  "other",
  "others",
  "like",
  "first",
  "years",
  "time",
  "make",
  "made",
  "before",
  "after",
  "must",
  "most",
  "always",
  "words",
  "live",
  "being",
  "give",
  "find",
  "feel",
  "another",
  "together",
  "important",
  "remember",
  "called",
  "receive",
  "become",
  "given",
  "without",
  "president",
  "name",
  "sister",
  "brother",
  "elder"
]);

const normalizationMap = {
  lord: "jesus christ",
  jesus: "jesus christ",
  christ: "jesus christ",
  faithful: "faith",
  faithfully: "faith",
  hopes: "hope",
  pray: "prayer",
  prayers: "prayer",
  praying: "prayer",
  hearts: "heart",
  families: "family",
  children: "child",
  parents: "parent",
  temples: "temple",
  covenant: "covenants",
  blessings: "blessing",
  members: "member",
  loves: "love",
  truths: "truth",
  saints: "saint",
  brothers: "brother",
  sisters: "sister",
  leaders: "leader",
  scriptures: "scripture",
  commandment: "commandments",
  ordinances: "ordinance",
  houses: "house",
  holders: "holder",
  blessings: "blessing"
};

const displayMap = {
  "jesus christ": "Jesus Christ",
  "joseph smith": "Joseph Smith",
  "holy ghost": "Holy Ghost",
  "book of mormon": "Book of Mormon",
  "doctrine and covenants": "Doctrine and Covenants",
  "pearl of great price": "Pearl of Great Price",
  adam: "Adam",
  eve: "Eve",
  abraham: "Abraham",
  moses: "Moses",
  noah: "Noah",
  isaiah: "Isaiah",
  nephi: "Nephi",
  moroni: "Moroni",
  alma: "Alma",
  helaman: "Helaman"
};

function formatTheme(theme) {
  return (
    displayMap[theme] ||
    theme.replace(
      /\b\w/g,
      letter => letter.toUpperCase()
    )
  );
}

// ============================
// Study Companion
// ============================

function renderStudyCompanion(talks) {

  const wordCounts = {};

  if (!talks.length) {
    studyCompanion.innerHTML = "";
    return;
  }

  const recommendedTalk =
    [...talks]
      .sort(
        (a, b) =>
          b.matches.length -
          a.matches.length
      )[0];

  const speakerTotals = {};

  talks.forEach(talk => {

    speakerTotals[talk.speaker] =
      (speakerTotals[talk.speaker] || 0)
      + talk.matches.length;
  });

  const recommendedSpeaker =
    Object.entries(speakerTotals)
      .sort(
        (a, b) =>
          b[1] - a[1]
      )[0];

  const conferenceTotals = {};
  const conferenceMetadata = {};

  talks.forEach(talk => {

    const conferenceKey =
      talk.month === 4
        ? `April ${talk.year}`
        : `October ${talk.year}`;

    conferenceMetadata[conferenceKey] = {
      year: talk.year,
      month: talk.month
    };

    conferenceTotals[conferenceKey] =
      (conferenceTotals[conferenceKey] || 0)
      + talk.matches.length;

  });

  const recommendedConference =
    Object.entries(conferenceTotals)
      .sort(
        (a, b) =>
          b[1] - a[1]
      )[0];

  talks.forEach(talk => {

    talk.matches.forEach(match => {

      const words =
        match.text
          .toLowerCase()
          .replace(/[^a-z\s]/g, "")
          .split(/\s+/);

      words.forEach(word => {

        if (
          word.length < 4 ||
          stopWords.has(word)
        ) {
          return;
        }

        const normalizedWord = normalizationMap[word] || word;
        wordCounts[normalizedWord] = (wordCounts[normalizedWord] || 0) + 1;
      });
    });
  });

  const topThemes =
    Object.entries(wordCounts)
      .sort(
        (a, b) =>
          b[1] - a[1]
      )
      .slice(0, 12);

  const conferenceInfo = conferenceMetadata[recommendedConference[0]];

  studyCompanion.innerHTML = `
    <div class="study-companion-card">

      <h3>Study Companion</h3>

      <div class="companion-grid">

        <div class="companion-item">
          <h4>📖 Recommended Talk</h4>
          <p class="companion-talk" data-id="${recommendedTalk.talkId}">${recommendedTalk.title}</p>
          <span>${recommendedTalk.matches.length} matches</span>
        </div>

        <div class="companion-item">
          <h4>🎙 Recommended Speaker</h4>
          <p class="companion-speaker" data-speaker="${recommendedSpeaker[0]}">${recommendedSpeaker[0]}</p>
          <span>${recommendedSpeaker[1]} matches</span>
        </div>

        <div class="companion-item">
          <h4>📅 Recommended Conference</h4>
          <p class="companion-conference" data-year="${conferenceInfo.year}" data-month="${conferenceInfo.month}">${recommendedConference[0]}</p>
          <span>${recommendedConference[1]} matches</span>
        </div>
        <div class="companion-item theme-companion">
          <h4>📚 Top Themes</h4>
          <div class="theme-list">
          ${topThemes.map(
    ([word]) =>
      `<span class="theme-tag">${formatTheme(word)}</span>`
  ).join("")}
        </div>
      </div>
    </div>
  </div>
  `;

  document
    .querySelector(".companion-speaker")
    ?.addEventListener(
      "click",
      () => {

        const speaker =
          document.querySelector(
            ".companion-speaker"
          ).dataset.speaker;

        const filteredTalks =
          currentTalkList.filter(
            talk =>
              talk.speaker === speaker
          );

        activeConferenceFilter.innerHTML = `
        <p class="active-filter">
          Showing:
          <strong>${speaker}</strong>

          <button id="clearConferenceFilter">Clear Filter</button></p>
      `;

        currentPage = 1;
        renderConferenceResults(sortTalks(filteredTalks));
        renderInsights(filteredTalks, speaker);
        renderStudyCompanion(filteredTalks);
      }
    );

  document
    .querySelector(".companion-conference")
    ?.addEventListener(
      "click",
      () => {

        const year =
          Number(
            document.querySelector(
              ".companion-conference"
            ).dataset.year
          );

        const month =
          Number(
            document.querySelector(
              ".companion-conference"
            ).dataset.month
          );

        const filteredTalks =
          currentTalkList.filter(
            talk =>
              talk.year === year &&
              talk.month === month
          );

        const conferenceDate =
          month === 4
            ? `April ${year}`
            : `October ${year}`;

        activeConferenceFilter.innerHTML = `
            <p class="active-filter">
              Showing:
              <strong>${conferenceDate}</strong>
    
              <button id="clearConferenceFilter">Clear Filter</button>
            </p>
          `;

        currentPage = 1;
        renderConferenceResults(sortTalks(filteredTalks));
        renderInsights(filteredTalks, conferenceDate);
        renderStudyCompanion(filteredTalks);
        renderConferenceCompanion(filteredTalks, conferenceDate, searchInput.value.trim());
      }
    );

  document
    .querySelector(".companion-talk")
    ?.addEventListener(
      "click",
      async () => {

        const talkId =
          document.querySelector(
            ".companion-talk"
          ).dataset.id;

        let fullTalk;

        if (talkCache[talkId]) {
          fullTalk = talkCache[talkId];
        }
        else {

          const response =
            await fetch(
              `https://openscriptureapi.org/api/conference/v1/lds/en/talk/${talkId}`
            );

          fullTalk = await response.json();
          talkCache[talkId] = fullTalk;
        }

        studyCompanionReading.innerHTML = `
        <div class="companion-reading-card">
          <div class="reading-header">
          <h3>Study Companion Reading</h3>

          <button id="clearReading" class="clear-reading">Clear Reading</button>
          </div>
          <h4>${fullTalk.title}</h4>
          <p><strong>${fullTalk.speaker}</strong></p>

          <p>${fullTalk.role || ""}</p>
          ${fullTalk.content.paragraphs
            .map(
              paragraph =>
                `<p>${paragraph.text}</p>`
            )
            .join("")}
        </div>
`;

        document
          .querySelector("#clearReading")
          ?.addEventListener(
            "click",
            () => {
              studyCompanionReading.innerHTML = "";
            }
          );
      }
    );
}

// ============================
// Conference Companion
// ============================

function renderConferenceCompanion(talks, conferenceName, searchTopic) {
  if (!talks.length) {
    conferenceCompanion.innerHTML = "";
    return;
  }

  const speakerCount = new Set(talks.map(talk => talk.speaker)).size;
  const matchCount = talks.reduce((total, talk) => total + talk.matches.length, 0);
  const wordCounts = {};

  talks.forEach(talk => {
    talk.matches.forEach(match => {

      const words =
        match.text
          .toLowerCase()
          .replace(
            /[^a-z\s]/g,
            ""
          )
          .split(/\s+/);

      words.forEach(word => {

        if (
          word.length < 4 ||
          stopWords.has(word)
        ) {
          return;
        }

        const normalizedWord = normalizationMap[word] || word;
        wordCounts[normalizedWord] = (wordCounts[normalizedWord] || 0) + 1;
      });
    });
  });

  const topThemes =
    Object.entries(wordCounts)
      .sort(
        (a, b) =>
          b[1] - a[1]
      )
      .slice(0, 10);

  const insightThemes =
    topThemes
      .slice(0, 4)
      .map(
        ([word]) => word
      );

  const displayThemes = insightThemes.map(theme => formatTheme(theme));

  const conferenceInsight =
    displayThemes.length > 1
      ? `${displayThemes.slice(0, -1).join(", ")} and ${displayThemes.at(-1)}`
      : displayThemes[0];

  conferenceCompanion.innerHTML = `
    <div class="conference-companion-card">

      <h3>Conference Companion</h3>
      <div class="conference-overview">
        <h4>${conferenceName}</h4>
        <p class="conference-topic">
        Search Topic: <strong>${searchTopic}</strong></p>

        <p>
          ${talks.length} talks ·
          ${speakerCount} speakers ·
          ${matchCount} topic matches found
        </p>
      </div>
      <div class="conference-themes">
      <div class="conference-insight">

        <h4>Conference Insight</h4>
        <p>
            The strongest recurring themes in the
            <strong>${conferenceName}</strong>
            conference were ${conferenceInsight}.</p>
      </div>

        <h4>Top Themes</h4>
        <div class="theme-list">

        ${topThemes.map(([word, count]) => `
              <span class="theme-tag">
                ${formatTheme(word)}
                (${count})
              </span>`).join("")}
        </div>
      </div>
    </div>
  `;

}

// ============================
// Insight Generation
// ============================

function renderInsights(talks, label) {

  const talkCount = talks.length;
  const speakerCount = new Set(talks.map(talk => talk.speaker)).size;
  const paragraphCount = talks.reduce((total, talk) => total + talk.matches.length, 0);
  const mostRelevantTalk = talks.length > 0 ? [...talks].sort((a, b) => b.matches.length - a.matches.length)[0] : null;
  const conferenceTotals = {};

  talks.forEach(talk => {

    const conferenceKey =
      talk.month === 4
        ? `April ${talk.year}`
        : `October ${talk.year}`;

    conferenceTotals[conferenceKey] = (conferenceTotals[conferenceKey] || 0) + talk.matches.length;
  });

  const mostRelevantConference =
    Object.entries(conferenceTotals)
      .sort((a, b) => b[1] - a[1])[0];

  insightResults.innerHTML = `
      <h3>Insight Summary</h3>
    
      <div class="insight-card">
    
        <div class="insight-header">
          <h3>Insights for ${label}</h3>
        </div>
    
        <div class="insight-metrics">
    
          <div class="metric-card">
            <div class="metric-number">${talkCount}</div>
            <div class="metric-label">Talks Found</div>
          </div>
    
          <div class="metric-card">
            <div class="metric-number">${paragraphCount}</div>
            <div class="metric-label">Paragraph Matches</div>
          </div>
    
          <div class="metric-card">
            <div class="metric-number">${speakerCount}</div>
            <div class="metric-label">Speakers Found</div>
          </div>
    
        </div>
    
        ${mostRelevantTalk ? `
          <div class="recommendation-card">
            <h4>Most Relevant Talk</h4>
            <p>${mostRelevantTalk.title}</p>
            <span>${mostRelevantTalk.matches.length}matches</span>
          </div>
        ` : ""}
    
        ${mostRelevantConference ? `
          <div class="recommendation-card">
            <h4>Most Relevant Conference</h4>
            <p>${mostRelevantConference[0]}</p>
            <span>${mostRelevantConference[1]} matches</span>
          </div>
        ` : ""}
      </div>
    `;
}


function clearConferenceExplorer() {

  conferenceExplorerResults.innerHTML = "";
  conferenceExplorerReading.innerHTML = "";
}

// ============================
// Conference Topic Search
// ============================

export async function searchConference() {

  clearConferenceExplorer();

  const searchTerm = searchInput.value.trim();
  localStorage.setItem("lastConferenceSearch", searchTerm);

  if (!searchTerm) { return; }

  speakerAnalytics.innerHTML = "";
  conferenceResults.innerHTML = "";
  decadeAnalytics.innerHTML = "";
  insightResults.innerHTML = "";

  loadingStatus.innerHTML = `
  <div class="loading-card">
    <div class="spinner"></div>
    <h3>Searching Conference Talks...</h3>
    <p>Gathering talks and building analytics.</p>
  </div>
`;


  try {

    const limit = 100;

    // Get first page
    const firstResponse = await fetch(
      `https://openscriptureapi.org/api/conference/v1/lds/en/search?q=${encodeURIComponent(searchTerm)}&limit=${limit}&offset=0`
    );

    const firstData = await firstResponse.json();
    const total = firstData.total;
    let allResults = [...firstData.results];

    // Get remaining pages (for operations, it should be offset < total, but for troubleshooting, set total = 500 or 100 for faster pulls)
    for (let offset = limit; offset < total; offset += limit) {

      const response = await fetch(
        `https://openscriptureapi.org/api/conference/v1/lds/en/search?q=${encodeURIComponent(searchTerm)}&limit=${limit}&offset=${offset}`
      );

      const data = await response.json();
      allResults.push(...data.results);
      const percent = Math.round((allResults.length / total) * 100);
      let loadingMessage = "Searching Conference Talks...";

      if (percent >= 95) { loadingMessage = "✓ Study Insights Ready"; }
      else if (percent >= 75) { loadingMessage = "Generating Study Insights..."; }
      else if (percent >= 50) { loadingMessage = "Building Conference Analytics..."; }
      else if (percent >= 25) { loadingMessage = "Collecting Conference Results..."; }

      loadingStatus.innerHTML = `
      <div class="loading-card">
      <div class="spinner"></div>
      <h3>${loadingMessage}</h3>
      <p>Loaded ${allResults.length} of ${total} matches</p>
      <div class="progress-bar">
      <div class="progress-fill" style="width:${percent}%"></div>
      </div>
      <p>${percent}% Complete</p>
    </div>`;
    }

    const talks = {};
    allResults.forEach(result => {

      if (!talks[result.talkId]) {

        talks[result.talkId] = {
          talkId: result.talkId,
          title: result.title,
          speaker: result.speaker,
          session: result.session,
          year: result.year,
          month: result.month,
          matches: []
        };
      }

      talks[result.talkId].matches.push({ paragraph: result.paragraph, text: result.text });
    });

    const talkList = Object.values(talks);
    currentTalkList = talkList;
    loadingStatus.innerHTML = "";
    currentPage = 1;
    renderConferenceResults(sortTalks(talkList));
    renderStudyCompanion(talkList);
    const speakerCounts = {};

    talkList.forEach(talk => {const speaker = talk.speaker; speakerCounts[speaker] = (speakerCounts[speaker] || 0) + 1;
    });

    const sortedSpeakers =
      Object.entries(speakerCounts)
        .sort((a, b) => b[1] - a[1]);

    sortedSpeakers
      .slice(0, 5)
      .forEach(([speaker, count]) => {

        speakerAnalytics.innerHTML += `
          <p class="analytics-item speaker-filter"
          data-speaker="${speaker}">
          <span class="label">${speaker}</span>
          <span class="count">${count}</span></p>`;
      });

    document.querySelectorAll(".speaker-filter").forEach(item => {

        item.addEventListener(
          "click",
          () => {

            const speaker = item.dataset.speaker;

            activeConferenceFilter.innerHTML = `
            <p class="active-filter">Showing: <strong>${speaker}</strong>
            <button id="clearConferenceFilter">Clear Filter</button></p>`;

            const filteredTalks =
              currentTalkList
                .filter(
                  talk =>
                    talk.speaker === speaker
                )

            currentPage = 1;
            renderConferenceResults(sortTalks(filteredTalks));
            renderInsights(filteredTalks, speaker);
            renderStudyCompanion(filteredTalks);

            document
              .querySelector("#clearConferenceFilter")
              ?.addEventListener(
                "click",
                () => {

                  activeConferenceFilter.innerHTML = "";
                  insightResults.innerHTML = "";
                  currentPage = 1;
                  renderConferenceResults(sortTalks(currentTalkList));
                }
              );
          }
        );
      });

    // ==========================================
    // Decade Analytics
    // ==========================================

    const decadeCounts = {};

    talkList.forEach(talk => {

      const decade =
        Math.floor(talk.year / 10) * 10;

      decadeCounts[decade] = (decadeCounts[decade] || 0) + 1;
    });

    const sortedDecades =
      Object.entries(decadeCounts)
        .sort((a, b) => b[1] - a[1]);

    decadeAnalytics.innerHTML = "";

    sortedDecades
      .slice(0, 7)
      .forEach(([decade, count]) => {

        decadeAnalytics.innerHTML += `
          <p class="analytics-item decade-filter"
          data-decade="${decade}">
          <span class="label">${decade}s</span>
          <span class="count">${count}</span></p>`;
      });

    document.querySelectorAll(".decade-filter").forEach(item => {

      item.addEventListener(
        "click",
        () => {

          const decade = Number(item.dataset.decade);

          activeConferenceFilter.innerHTML = `
              <p class="active-filter">
                Showing:
                <strong>${decade}s</strong>
    
                <button id="clearConferenceFilter">Clear Filter</button></p>`;

          const filteredTalks =
            currentTalkList.filter(
              talk =>
                Math.floor(talk.year / 10) * 10
                === decade
            );

          currentPage = 1;
          renderConferenceResults(sortTalks(filteredTalks));
          renderInsights(filteredTalks, `${decade}s`);
          renderStudyCompanion(filteredTalks);

          document
            .querySelector("#clearConferenceFilter")
            ?.addEventListener(
              "click",
              () => {

                activeConferenceFilter.innerHTML = "";
                insightResults.innerHTML = "";
                currentPage = 1;
                renderConferenceResults(sortTalks(currentTalkList));
              }
            );
        }
      );
    });

  } catch (error) {
    console.error(error);
    conferenceResults.textContent = `Error: ${error.message}`;
  }
}