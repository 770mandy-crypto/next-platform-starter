// The game screen as plain markup. The engine (engine.js) looks these elements up by id.
export const MARKUP = `
<canvas id="c"></canvas>
<div id="hurt"></div>
<div id="speed"></div>
<div id="hud">
  <div id="score">0</div>
  <div id="rank"></div>
  <div class="lbl">עוד <span id="toCoins">50</span> גירבוצים ל־100 מטבעות</div>
  <div class="bar"><i id="levelFill"></i></div>
  <div class="lbl clicker">מד נחת</div>
  <div class="bar clicker"><i id="chillFill"></i></div>
  <div id="runInfo" hidden></div>
  <div id="sneakInfo" hidden></div>
  <div id="fightInfo" hidden></div>
</div>
<div id="watch" hidden></div>
<div id="coins" class="chip">🪙 <span id="coinsN">0</span></div>
<div id="combo" hidden></div>
<button id="tvCh" hidden>📺 ערוץ</button>
<div id="nameChip" hidden></div>
<div id="onlineChip" hidden></div>
<div id="peerLabels"></div>
<button id="mute" class="chip" aria-label="השתקה">🔊</button>
<div id="bubble"></div>
<div id="banner"></div>
<div id="commentary"></div>
<div id="hint">לחצו / הקישו על רווח כדי לגרבץ</div>
<div id="best"></div>
<button id="shopBtn">🛒 חנות</button>
<button id="modeBtn">🚓 בריחה</button>
<button id="sneakBtn">😳 בסתר</button>
<button id="fightBtn">🥊 מכות</button>
<button id="lifeBtn">💕 זוגיות</button>
<button id="togetherBtn">👫 ביחד</button>
<button id="socialBtn">🏆 שיאים</button>
<div id="runOver" hidden>
  <div id="runCard" role="dialog" aria-label="נתפסת">
    <h2>🚓 נתפסת!</h2>
    <p id="runStats"></p>
    <button id="runAgain">לברוח שוב</button>
    <button id="runHome" class="alt">חזרה לסלון</button>
  </div>
</div>
<div id="sneakOver" hidden>
  <div id="runCard" role="dialog" aria-label="נתפסת מגרבץ">
    <h2>😳 תפסו אותך!</h2>
    <p id="sneakStats"></p>
    <button id="sneakAgain">לנסות שוב</button>
    <button id="sneakHome" class="alt">חזרה לסלון</button>
  </div>
</div>
<div id="fightOver" hidden>
  <div id="runCard" role="dialog" aria-label="הפסדת בקרב">
    <h2>🥊 הפסדת!</h2>
    <p id="fightStats"></p>
    <button id="fightAgain">סיבוב חדש</button>
    <button id="fightHome" class="alt">חזרה לסלון</button>
  </div>
</div>
<div id="shop" hidden>
  <div id="sheet" role="dialog" aria-label="חנות">
    <div id="shopHead">
      <h2>🛒 החנות</h2>
      <span id="shopCoins"></span>
      <button id="shopClose" aria-label="סגירה">✕</button>
    </div>
    <div id="shopTools">
      <button id="dailyBtn">🎁 מתנה יומית</button>
      <button id="autoBtn">🤖 אוטו</button>
      <button id="gfxBtn">✨ גרפיקה</button>
      <button id="resetBtn">🔄 איפוס נקודות</button>
    </div>
    <div id="tabs"></div>
    <div id="items"></div>
  </div>
</div>
<div id="login" hidden>
  <div class="card" role="dialog" aria-label="שם שחקן">
    <h2>👋 איך קוראים לך?</h2>
    <p>השם יופיע בטבלת השיאים העולמית ובסלון המשותף</p>
    <input id="loginName" maxlength="16" placeholder="שם השחקן" autocomplete="off">
    <button id="loginGo" class="primary">כניסה</button>
  </div>
</div>
<div id="social" hidden>
  <div class="card" role="dialog" aria-label="שיאים וחברים">
    <h2 id="socTitle">🏆 שיא עולם</h2>
    <div id="socTabs">
      <button data-t="world" class="on">🌍 שיא עולם</button>
      <button data-t="friends">👥 חברים</button>
    </div>
    <div id="socList"></div>
    <div id="socAdd" class="addRow" hidden>
      <input id="friendName" maxlength="16" placeholder="שם חבר להוספה" autocomplete="off">
      <button id="friendAdd" class="primary" style="flex:none;padding:12px 16px">הוסף</button>
    </div>
    <button id="socClose" class="ghost">סגירה</button>
  </div>
</div>
<div id="confirmWrap" hidden>
  <div class="card" role="dialog" aria-label="איפוס">
    <h2>🔄 איפוס נקודות?</h2>
    <p>כל המטבעות, הניקוד והסקינים שקנית יימחקו. השם שלך יישאר. אין חזרה!</p>
    <button id="confirmYes" class="primary" style="background:#ff5a4a;color:#fff">כן, אפס הכל</button>
    <button id="confirmNo" class="ghost">ביטול</button>
  </div>
</div>
<div id="life" hidden>
  <div id="lifeHead">
    <h2 id="lifeTitle">💕 זוגיות וחיים</h2>
    <span id="lifeStrikes"></span>
  </div>
  <div id="lifeWeek"><i></i></div>
  <div id="lifeMeters"></div>
  <div id="lifeArena"><div id="lifeTasks"></div>
    <div id="lifeOver" hidden>
      <div class="card" role="dialog" aria-label="סיום">
        <h2 id="lifeOverTitle"></h2>
        <p id="lifeOverText"></p>
        <button id="lifeNext" class="primary"></button>
        <button id="lifeQuit" class="ghost">חזרה לסלון</button>
      </div>
    </div>
  </div>
  <div id="lifeEnergyWrap">⚡ <div id="lifeEnergy"><i></i></div></div>
  <div id="lifeHint">הקש על מד כדי לטפל בו · טפל במשימות לפני שהזמן נגמר · אל תיתן לאף מד להתרוקן</div>
</div>
<div id="loading">טוען את הסלון…</div>
`;
