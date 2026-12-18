#!/usr/bin/env python3
"""Headless regression checks for the Akiyama Line game.

Run from the project root:  python3 tools/qa_playtest.py
Requires Playwright for Python and Chromium.
"""
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

PORT = 8137
BASE = f"http://127.0.0.1:{PORT}/index.html"
FAB_ASSET = "assets/models/crowd/fab_riya_hero.glb"
TEST_URL = BASE + ("?fab=1" if os.path.exists(FAB_ASSET) else "")
results = []
errors = []


def js_click(page, selector, **kwargs):
    page.evaluate("(sel) => document.querySelector(sel)?.click()", selector)
    page.wait_for_timeout(120)


def check(name, condition, detail=""):
    results.append((name, bool(condition), detail))


def main():
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(0.8)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--use-angle=swiftshader",
                    "--autoplay-policy=no-user-gesture-required",
                ],
            )
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.add_init_script("localStorage.setItem('akiyama-quality','low'); localStorage.setItem('akiyama-coach-v1','1'); window.__AKIYAMA_QA__ = true;")
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.goto(TEST_URL, wait_until="load")
            page.add_style_tag(content="*, *::before, *::after { transition: none !important; animation: none !important; }")
            page.wait_for_selector("#menu:not(.hidden)", state="visible", timeout=90000)
            page.evaluate("() => document.getElementById('loading')?.remove()")
            page.wait_for_function("() => window.__TRAIN_DEV__ && window.__TRAIN_DEV__.camera", timeout=35000)
            page.wait_for_timeout(800)

            check("boot: menu visible", page.is_visible("#menu"))
            menu_cam = page.evaluate("() => { const T=window.__TRAIN_DEV__; return {dist:T.camera.position.distanceTo(T.train.root.position)}; }")
            check("menu: camera frames the train", 10 < menu_cam["dist"] < 40, str(menu_cam))
            spawn_audit = page.evaluate("""async () => {
              const THREE = await import('/vendor/three.module.js');
              const T = window.__TRAIN_DEV__;
              const cam = T.camera.position;
              const oversized = [];
              const near = [];
              const canopyNear = [];
              T.world.scene.traverse((o) => {
                if (!o.isMesh || !o.visible || !o.geometry) return;
                o.geometry.computeBoundingBox?.();
                const bb = o.geometry.boundingBox;
                if (!bb) return;
                const world = new THREE.Box3().copy(bb).applyMatrix4(o.matrixWorld);
                const size = new THREE.Vector3();
                world.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z);
                let ancestor = o;
                const chain = [];
                while (ancestor) { chain.push(ancestor.name || ''); ancestor = ancestor.parent; }
                const inTrain = chain.some((name) => /train/i.test(name));
                const fab = chain.includes('Sketchfab_Scene') || chain.includes('Scene');
                if (fab && !inTrain && maxDim > 20) oversized.push({ name: o.name, dim: +maxDim.toFixed(1), chain: chain.slice(0, 3) });
                if (!inTrain && maxDim < 2000 && world.distanceToPoint(cam) < 6 && maxDim > 8) {
                  near.push({ name: o.name, dim: +maxDim.toFixed(1), chain: chain.slice(0, 3) });
                }
                if (o.userData?.stationCanopy) {
                  if (world.distanceToPoint(cam) < 12) canopyNear.push({ dim: +maxDim.toFixed(1) });
                }
              });
              return { oversized, near, canopyNear };
            }""")
            check("assets: Fab meshes stay within the size cap", not spawn_audit["oversized"], str(spawn_audit["oversized"][:3]))
            check("spawn: no oversized prop within 6 m of camera", not spawn_audit["near"], str(spawn_audit["near"][:3]))
            check("station: overhead canopy is culled around the camera", not spawn_audit["canopyNear"], str(spawn_audit["canopyNear"][:3]))
            check("boot: scenario picker", page.is_visible('.scenario-chip[data-scenario="express"]'))
            picker = page.evaluate("""() => {
              const p = document.querySelector('.scenario-picker');
              const chips = [...document.querySelectorAll('.scenario-chip')];
              const pr = p.getBoundingClientRect();
              const last = chips[chips.length - 1].getBoundingClientRect();
              return { count: chips.length, overflow: p.scrollWidth > p.clientWidth + 1, lastRight: last.right, right: pr.right };
            }""")
            check("menu: all 6 scenario cards available", picker["count"] == 6, str(picker))
            menu_modes = page.evaluate("""() => ({ modes:document.querySelectorAll('[data-menu-mode]').length, visible:[...document.querySelectorAll('.scenario-chip')].filter((c)=>getComputedStyle(c).display!=='none').length })""")
            check("menu: mode selector trims the scenario list", menu_modes["modes"] == 3 and menu_modes["visible"] == 2, str(menu_modes))
            guide = page.evaluate("""() => ({ guide:document.querySelectorAll('.menu-guide span').length, extraHidden:document.getElementById('scenarioExtra')?.classList.contains('hidden') })""")
            check("menu: three-step guide and collapsed advanced actions", guide["guide"] == 3 and guide["extraHidden"], str(guide))
            js_click(page, "#tutorialBtn")
            page.wait_for_timeout(120)
            coach = page.evaluate("""() => ({ open:!document.getElementById('coachModal').classList.contains('hidden'), steps:document.querySelectorAll('#coachModal .coach-steps > div').length, title:document.getElementById('coachTitle').textContent })""")
            check("menu: new-player guide can be reopened", coach["open"] and coach["steps"] == 4 and "四件事" in coach["title"], str(coach))
            js_click(page, "#coachSkipBtn")
            page.wait_for_timeout(80)
            js_click(page, "#morePlayBtn")
            page.wait_for_timeout(80)
            more_open = page.evaluate("() => !document.getElementById('scenarioExtra').classList.contains('hidden')")
            check("menu: more-play actions expand on demand", more_open)
            js_click(page, "#morePlayBtn")
            special_menu = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const c=g.career; const old=c.bestContractStreak; c.bestContractStreak=3; g.ui.setCareerButton(g.careerUiData()); const shown=!document.getElementById('specialBtn').classList.contains('hidden'); c.bestContractStreak=old; g.ui.setCareerButton(g.careerUiData()); return {shown}; }""")
            check("menu: elite special service unlocks at 3 streak", special_menu["shown"], str(special_menu))

            # Achievements gallery
            page.evaluate("document.getElementById('achievementsBtn').click()")
            page.wait_for_timeout(250)
            ach0 = page.evaluate("""() => {
              const modal = document.getElementById('achievementsModal');
              const rows = [...document.querySelectorAll('#achievementsList .achievement-item')];
              const panel = modal.querySelector('.achievements-panel').getBoundingClientRect();
              return {open: !modal.classList.contains('hidden'), rows: rows.length,
                unlocked: rows.filter((r) => r.classList.contains('unlocked')).length,
                progress: document.getElementById('achievementsProgress').textContent,
                text: document.getElementById('achievementsList').textContent,
                fits: panel.width <= window.innerWidth + 1 && panel.height <= window.innerHeight + 1};
            }""")
            check("achievements: gallery lists all 20", ach0["open"] and ach0["rows"] == 20 and "初次环线" in ach0["text"] and "调车员" in ach0["text"] and "每周之星" in ach0["text"] and "货运达人" in ach0["text"] and "保养大师" in ach0["text"] and ach0["fits"], str(ach0))
            js_click(page, '[data-achievement-filter="freight"]')
            filter_count = page.evaluate("""() => [...document.querySelectorAll('#achievementsList .achievement-item')].filter((row) => row.style.display !== 'none').length""")
            filter_label = page.evaluate("""() => document.querySelector('[data-achievement-filter="freight"]').textContent""")
            check("achievements: category filters narrow the gallery", filter_count == 4 and "4" in filter_label, str(filter_count) + " · " + filter_label)
            js_click(page, '[data-achievement-filter="all"]')
            page.evaluate("""() => { const g = window.__TRAIN_DEV__.game; g.achievements = new Set(['first_lap','perfect_stop']); g.openAchievements(); }""")
            page.wait_for_timeout(200)
            ach1 = page.evaluate("""() => {
              const rows = [...document.querySelectorAll('#achievementsList .achievement-item')];
              const unlocked = rows.filter((r) => r.classList.contains('unlocked'));
              return {unlocked: unlocked.length, names: unlocked.map((r) => r.querySelector('b').textContent),
                progress: document.getElementById('achievementsProgress').textContent,
                bar: document.getElementById('achievementsBar').style.width};
            }""")
            check("achievements: unlocked state and progress", ach1["unlocked"] == 2 and "初次环线" in ach1["names"] and ach1["progress"] == "2 / 20" and ach1["bar"] == "10%", str(ach1))
            js_click(page, '[data-close="achievementsModal"]')
            page.wait_for_timeout(150)
            ach2 = page.evaluate("() => document.getElementById('achievementsModal').classList.contains('hidden')")
            check("achievements: closes back to menu", ach2)
            achievement_banner = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.achievements.delete('branch_runner'); g.unlockAchievement('branch_runner'); const el=document.getElementById('achievementUnlock'); return {visible:!el.classList.contains('hidden'), text:el.textContent, counted:g.achievements.has('branch_runner')}; }""")
            check("achievements: unlock banner slides in", achievement_banner["visible"] and "支线司机" in achievement_banner["text"] and achievement_banner["counted"], str(achievement_banner))
            js_click(page, "#codexBtn")
            page.wait_for_timeout(200)
            codex = page.evaluate("""() => ({ open:!document.getElementById('codexModal').classList.contains('hidden'), cards:document.querySelectorAll('#codexList .codex-card').length, progress:document.getElementById('codexProgress').textContent, ach:window.__TRAIN_DEV__.game.achievements.has('codex_collector'), text:document.getElementById('codexList').textContent })""")
            check("codex: gallery lists vehicles, lines, cargo and stations", codex["open"] and codex["cards"] >= 13 and codex["progress"].endswith("/ 13") and not codex["ach"] and "在松谷道岔进入支线" in codex["text"], str(codex))
            codex_reward = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {rewards:[...g.codexRewards], credits:g.career.credits}; }""")
            check("codex: collection milestones grant credits", 3 in codex_reward["rewards"] and codex_reward["credits"] >= 80, str(codex_reward))
            codex_complete = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.codex=new Set(g.codexEntries().map((entry)=>entry.id)); g.claimCodexRewards(); const root=document.getElementById('celebration'); const result={visible:!root.classList.contains('hidden'), eyebrow:document.getElementById('celebrationEyebrow')?.textContent}; root.classList.add('hidden'); return result; }""")
            check("codex: completing the book shows a celebration", codex_complete["visible"] and codex_complete["eyebrow"] == 'CODEX COMPLETE', str(codex_complete))
            page.evaluate("() => document.querySelector('#codexList .codex-card').click()")
            page.wait_for_timeout(150)
            codex_detail = page.evaluate("""() => ({ open:!document.getElementById('codexDetailModal').classList.contains('hidden'), title:document.getElementById('codexDetailTitle').textContent, desc:document.getElementById('codexDetailDesc').textContent })""")
            check("codex: card opens a detail page", codex_detail["open"] and "Transperth" in codex_detail["title"] and len(codex_detail["desc"]) > 4, str(codex_detail))
            js_click(page, '[data-close="codexDetailModal"]')
            page.wait_for_timeout(100)
            js_click(page, '[data-close="codexModal"]')
            page.wait_for_timeout(120)
            check("codex: closes back to menu", page.evaluate("() => document.getElementById('codexModal').classList.contains('hidden')"))
            js_click(page, "#dailyGoalsBtn")
            page.wait_for_timeout(150)
            daily_goals = page.evaluate("""() => ({ open:!document.getElementById('dailyGoalsModal').classList.contains('hidden'), rows:document.querySelectorAll('#dailyGoalsList .daily-goal').length })""")
            check("daily: three goals shown in the menu", daily_goals["open"] and daily_goals["rows"] == 3, str(daily_goals))
            daily_reset = page.evaluate("() => document.getElementById('goalsReset').textContent")
            check("daily: refresh countdown is shown", "刷新" in daily_reset and any(ch.isdigit() for ch in daily_reset), daily_reset)
            js_click(page, '[data-close="dailyGoalsModal"]')
            js_click(page, "#weeklyGoalsBtn")
            page.wait_for_timeout(120)
            weekly_goals = page.evaluate("""() => ({ open:!document.getElementById('dailyGoalsModal').classList.contains('hidden'), title:document.getElementById('dailyGoalsTitle').textContent, rows:document.querySelectorAll('#dailyGoalsList .daily-goal').length })""")
            check("weekly: three weekly goals shown", weekly_goals["open"] and weekly_goals["rows"] == 3 and "本周" in weekly_goals["title"], str(weekly_goals))
            weekly_reset = page.evaluate("() => document.getElementById('goalsReset').textContent")
            check("weekly: refresh countdown is shown", "刷新" in weekly_reset and any(ch.isdigit() for ch in weekly_reset), weekly_reset)
            js_click(page, '[data-close="dailyGoalsModal"]')
            js_click(page, "#medalBtn")
            page.wait_for_timeout(120)
            medals_panel = page.evaluate("""() => ({ open:!document.getElementById('medalPanelModal').classList.contains('hidden'), rows:document.querySelectorAll('#medalPanelList .medal-row').length })""")
            check("medals: progress panel lists all six stations", medals_panel["open"] and medals_panel["rows"] == 6, str(medals_panel))
            js_click(page, '[data-close="medalPanelModal"]')
            weekly_clear = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              localStorage.removeItem('akiyama-goal-history');
              g.weekly = { week: g.weekKey(), services: 10, cleanStops: 20, credits: 3000, claimed: [] };
              g.claimWeeklyGoal('services');
              g.claimWeeklyGoal('cleanStops');
              g.claimWeeklyGoal('credits');
              const root = document.getElementById('celebration');
              const result = {
                eyebrow: document.getElementById('celebrationEyebrow')?.textContent ?? '',
                title: document.getElementById('celebrationTitle')?.textContent ?? '',
                visible: !root.classList.contains('hidden'),
                history: JSON.parse(localStorage.getItem('akiyama-goal-history') || '[]').length,
              };
              root.classList.add('hidden');
              document.getElementById('dailyGoalsModal').classList.add('hidden');
              return result;
            }""")
            check("weekly: clearing all goals shows a celebration", weekly_clear["visible"] and weekly_clear["eyebrow"] == 'WEEKLY GOALS CLEAR' and "本周目标" in weekly_clear["title"] and weekly_clear["history"] == 3, str(weekly_clear))
            history = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.openGoalHistory();
              const rows = [...document.querySelectorAll('#dailyGoalsList .goal-history-row')];
              return {
                open: !document.getElementById('dailyGoalsModal').classList.contains('hidden'),
                rows: rows.length,
                total: document.getElementById('goalsSub')?.textContent ?? '',
                first: rows[0]?.textContent ?? '',
                active: document.querySelector('[data-goal-period="history"]')?.classList.contains('active') ?? false,
              };
            }""")
            check("history: claimed goals are listed with their rewards", history["open"] and history["rows"] == 3 and "¥1500" in history["total"] and "+¥600" in history["first"] and history["active"], str(history))
            js_click(page, '[data-close="dailyGoalsModal"]')
            page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.stationMedals = { qingchuan: 0.8, chaba: 0.3, yunling: 0.5 };
              g.openMedals();
            }""")
            page.wait_for_timeout(120)
            medal_board = page.evaluate("""() => {
              const rows = [...document.querySelectorAll('#medalPanelList .medal-row')];
              return {
                rows: rows.length,
                first: rows[0]?.textContent ?? '',
                rank: rows[0]?.querySelector('.medal-rank')?.textContent ?? '',
                count: document.getElementById('medalCount')?.textContent ?? '',
                best: document.getElementById('medalBest')?.textContent ?? '',
                gold: document.querySelector('#medalSummary .medal-stat.gold b')?.textContent ?? '',
                rewards: document.querySelectorAll('#medalRewards .medal-reward').length,
              };
            }""")
            check("medals: leaderboard ranks stations by best error", medal_board["rows"] == 6 and medal_board["rank"] == '#1' and "茶畑" in medal_board["first"] and medal_board["gold"] == '1' and medal_board["count"] == '3 / 6' and "茶畑" in medal_board["best"] and medal_board["rewards"] == 3, str(medal_board))
            medal_claim = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              localStorage.removeItem('akiyama-medal-rewards');
              g.medalRewards = g.loadMedalRewards();
              const before = g.career.credits;
              const ok = g.claimMedalReward('medal-3');
              const buttons = [...document.querySelectorAll('#medalRewards .medal-reward')];
              return {
                ok,
                delta: g.career.credits - before,
                stored: JSON.parse(localStorage.getItem('akiyama-medal-rewards') || '[]'),
                states: buttons.map((b) => b.querySelector('small')?.textContent ?? ''),
              };
            }""")
            check("medals: milestone reward claims credits", medal_claim["ok"] and medal_claim["delta"] == 150 and "medal-3" in medal_claim["stored"] and medal_claim["states"][0] == '已领取' and medal_claim["states"][1] == '3 / 6', str(medal_claim))
            medal_master = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.stationMedals = { qingchuan: 0.2, chaba: 0.2, yunling: 0.2, hupan: 0.2, xiqiao: 0.2, songgu: 0.2 };
              g.openMedals();
              const before = g.career.credits;
              g.claimMedalReward('medal-6');
              g.claimMedalReward('gold-6');
              const root = document.getElementById('celebration');
              const result = {
                delta: g.career.credits - before,
                claimed: [...g.medalRewards],
                visible: !root.classList.contains('hidden'),
                eyebrow: document.getElementById('celebrationEyebrow')?.textContent ?? '',
              };
              root.classList.add('hidden');
              document.getElementById('medalPanelModal').classList.add('hidden');
              return result;
            }""")
            check("medals: all milestones show a celebration", medal_master["delta"] == 800 and len(medal_master["claimed"]) == 3 and medal_master["visible"] and medal_master["eyebrow"] == 'MEDAL MASTER', str(medal_master))
            streak = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              localStorage.removeItem('akiyama-goal-streak-rewards');
              localStorage.setItem('akiyama-goal-streak', JSON.stringify({ date: g.yesterdayKey(), count: 2 }));
              g.dailyStreak = g.loadDailyStreak();
              g.daily = { date: g.dailyKey(), services: 2, cleanStops: 5, credits: 600, claimed: [] };
              const before = g.career.credits;
              g.claimDailyGoal('services');
              g.claimDailyGoal('cleanStops');
              g.claimDailyGoal('credits');
              const root = document.getElementById('celebration');
              const result = {
                count: g.dailyStreak.count,
                text: document.getElementById('goalStreak').textContent,
                delta: g.career.credits - before,
                rewards: JSON.parse(localStorage.getItem('akiyama-goal-streak-rewards') || '[]'),
                day: JSON.parse(localStorage.getItem('akiyama-goal-streak') || '{}').date,
                today: g.dailyKey(),
                visible: !root.classList.contains('hidden'),
              };
              root.classList.add('hidden');
              document.getElementById('dailyGoalsModal').classList.add('hidden');
              return result;
            }""")
            check("daily: full clear advances the streak and pays a milestone", streak["count"] == 3 and "连续完成 3 天" in streak["text"] and streak["delta"] == 570 and 3 in streak["rewards"] and streak["day"] == streak["today"] and streak["visible"], str(streak))
            js_click(page, '[data-close="medalPanelModal"]')
            page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              localStorage.removeItem('akiyama-leaderboard');
              for (let i = 1; i <= 7; i++) g.recordLeaderboard({key:'loop', score:i * 10, max:600, grade:'B', label:'黄昏环线'});
            }""")
            page.evaluate("document.getElementById('leaderboardBtn').click()")
            page.wait_for_timeout(250)
            lb = page.evaluate("""() => {
              const rows = [...document.querySelectorAll('#leaderboardList .garage-item')];
              const stored = JSON.parse(localStorage.getItem('akiyama-leaderboard') || '{}').loop ?? [];
              return {open:!document.getElementById('leaderboardModal').classList.contains('hidden'), count:rows.length, first:rows[0]?.querySelector('b')?.textContent ?? '', stored:stored.length};
            }""")
            check("P5: local leaderboard keeps top five", lb["open"] and lb["count"] == 5 and "70" in lb["first"] and lb["stored"] == 5, str(lb))
            js_click(page, '[data-close="leaderboardModal"]')
            page.wait_for_timeout(150)

            # Intro and cab entry
            page.evaluate("document.getElementById('startBtn').click()")
            page.wait_for_timeout(4300)
            intro_state = page.evaluate(
                "() => ({cine: !document.getElementById('cinematic').classList.contains('hidden'), hud: !document.getElementById('hud').classList.contains('hidden')})"
            )
            check("intro: cinematic ended, HUD restored", not intro_state["cine"] and intro_state["hud"], str(intro_state))
            tutorial = page.evaluate("""() => ({ open:!document.getElementById('tutorialPanel').classList.contains('hidden'), title:document.getElementById('tutorialTitle').textContent, count:document.getElementById('tutorialCount').textContent })""")
            check("tutorial: first run starts with a guided step", tutorial["open"] and "W" in tutorial["title"] and "1 / 4" in tutorial["count"], str(tutorial))
            for _ in range(4):
                page.evaluate("document.getElementById('tutorialNextBtn').click()")
                page.wait_for_timeout(40)
            tutorial_done = page.evaluate("""() => ({ hidden:document.getElementById('tutorialPanel').classList.contains('hidden'), seen:!!localStorage.getItem('akiyama-tutorial-v2') })""")
            check("tutorial: four steps dismiss and persist", tutorial_done["hidden"] and tutorial_done["seen"], str(tutorial_done))
            page.wait_for_function("document.body.dataset.trainModel === 'transperth'", timeout=45000)
            high_spec = page.evaluate("""() => {
              const t = window.__TRAIN_DEV__.train;
              const h = t.highSpec;
              const set = h.sets[0];
              const door = set.getObjectByName('door_back_left_b');
              h.update(0, 0); set.updateMatrixWorld(true);
              const p0 = door.matrixWorld.elements.slice(12, 15);
              h.update(0, 1); set.updateMatrixWorld(true);
              const p1 = door.matrixWorld.elements.slice(12, 15);
              const dm = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
              const actions = h.doorActions.map((a) => a.time);
              const wheel = h.wheels[0];
              const w0 = wheel.object.quaternion.clone();
              h.update(0, t.doorProgress, 1);
              const wheelDelta = w0.angleTo(wheel.object.quaternion);
              h.update(0, t.doorProgress, t.wheelRotation);
              const names = {};
              h.group.traverse((o) => { if (o.name) names[o.name] = (names[o.name] || 0) + 1; });
              return {model: document.body.dataset.trainModel, ready: h.ready, sets: h.sets.length,
                children: h.group.children.length, doorMotion: dm, actions,
                wheels: h.wheels.length, wheelDelta, livery: h.liveryTexture?.name,
                instancedGroups: h.instancedGroups.length, instanceRecords: h.instanceRecords.length,
                names};
            }""")
            check("high-spec: Transperth four-car exterior loaded", high_spec["model"] == "transperth" and high_spec["ready"] and high_spec["sets"] == 2 and high_spec["children"] >= 6 and high_spec["wheels"] == 16 and high_spec["livery"] == "akiyama_livery" and high_spec["instancedGroups"] >= 4 and high_spec["instanceRecords"] >= 80 and high_spec["names"].get("shadow-proxy", 0) == 1, str(high_spec))
            quality_now = page.evaluate("""() => { const h = window.__TRAIN_DEV__.train.highSpec; return {quality: h.quality, textureSize: h.textureSize, map: h.liveryTexture?.image?.width}; }""")
            check("high-spec: low quality uses half-resolution textures", quality_now["quality"] == "low" and quality_now["textureSize"] == 512, str(quality_now))
            storm = page.evaluate("""() => {
              const T = window.__TRAIN_DEV__;
              const w = T.world;
              w.setWeather(true);
              w.triggerLightning(T.camera.position);
              const r = {flash: w.lightningFlash, bolt: w.lightningSprite?.visible, light: w.lightningLight?.intensity, textures: w.lightningTextures?.length};
              w.clearLightning();
              w.setWeather(false);
              return r;
            }""")
            check("storm: lightning bolt, flash and local light", storm["flash"] > 0 and storm["bolt"] and storm["light"] > 0 and storm["textures"] >= 3, str(storm))
            check("high-spec: doors animate with train state", high_spec["doorMotion"] > 0.2 and all(abs(t - 1.52) < 0.02 for t in high_spec["actions"]), str(high_spec))
            check("high-spec: wheel quaternions follow wheel rotation", high_spec["wheelDelta"] > 0.5, str(high_spec))
            instanced_door = page.evaluate("""async () => {
              const T = window.__TRAIN_DEV__;
              const THREE = await import('./vendor/three.module.js');
              const h = T.train.highSpec;
              const rec = h.instanceRecords.find((r) => /door/i.test(r.mesh.name));
              const a = new THREE.Matrix4(), b = new THREE.Matrix4();
              h.update(0, 0, 0); rec.instanced.getMatrixAt(rec.index, a);
              h.update(0, 1, 0); rec.instanced.getMatrixAt(rec.index, b);
              let delta = 0;
              for (let i = 0; i < 16; i++) delta += Math.abs(a.elements[i] - b.elements[i]);
              h.update(0, T.train.doorProgress, T.train.wheelRotation);
              return {name: rec.mesh.name, delta};
            }""")
            check("high-spec: instanced door leaves follow animation", instanced_door["delta"] > 0.2, str(instanced_door))
            check("high-spec: front branding and gangway present", high_spec["names"].get("front-destination", 0) == 1 and high_spec["names"].get("front-badge", 0) == 1 and high_spec["names"].get("akiyama-side-decal", 0) == 8 and high_spec["names"].get("gangway-bellows", 0) == 1, str(high_spec["names"]))
            lod = page.evaluate("""() => {
              const t = window.__TRAIN_DEV__.train;
              const h = t.highSpec;
              t.setViewDistance(300);
              const far = h.interiorMeshes.every((m) => !m.visible);
              t.setViewDistance(20);
              const near = h.interiorMeshes.every((m) => m.visible);
              t.setViewDistance(0);
              return {count: h.interiorMeshes.length, far, near};
            }""")
            check("high-spec: LOD hides interior beyond 120 m", lod["count"] > 0 and lod["far"] and lod["near"], str(lod))
            far_lod = page.evaluate("""() => {
              const t = window.__TRAIN_DEV__.train;
              const h = t.highSpec;
              const cab = t.cabViewMode;
              t.setCabViewMode(false);
              t.setViewDistance(500);
              const far = {lodFar: t.lodFar, exterior: t.exterior.visible, high: h.group.visible};
              t.setViewDistance(20);
              const near = {lodFar: t.lodFar, exterior: t.exterior.visible, high: h.group.visible};
              t.setCabViewMode(cab);
              return {far, near};
            }""")
            check("high-spec: far LOD swaps to procedural shell", far_lod["far"]["lodFar"] and far_lod["far"]["exterior"] and not far_lod["far"]["high"] and not far_lod["near"]["lodFar"] and not far_lod["near"]["exterior"], str(far_lod))
            audio_state = page.evaluate("() => { const a=window.__TRAIN_DEV__.game.audio; return {music:!!a.musicSource, duration:a.musicSource?.buffer?.duration ?? 0, duck:a.musicDuck}; }")
            check("Audio: generated ambient music loaded", audio_state["music"] and audio_state["duration"] > 20, str(audio_state))
            audio_layers = page.evaluate("""() => { const a=window.__TRAIN_DEV__.game.audio; return {crowd:!!a.crowdSource, crowdGain:!!a.crowdGain, door:typeof a.doorSound === 'function', setCrowd:typeof a.setCrowd === 'function'}; }""")
            check("Audio: crowd ambience and door layers available", audio_layers["crowd"] and audio_layers["crowdGain"] and audio_layers["door"] and audio_layers["setCrowd"], str(audio_layers))
            page.evaluate("() => window.__TRAIN_DEV__.game.audio.setMusicTrack('night')")
            page.wait_for_timeout(500)
            track_night = page.evaluate("() => window.__TRAIN_DEV__.game.audio.musicTrack")
            page.evaluate("() => window.__TRAIN_DEV__.game.audio.setMusicTrack('rain')")
            page.wait_for_timeout(500)
            track_rain = page.evaluate("() => window.__TRAIN_DEV__.game.audio.musicTrack")
            page.evaluate("() => window.__TRAIN_DEV__.game.audio.setMusicTrack('fog')")
            page.wait_for_timeout(500)
            track_fog = page.evaluate("() => window.__TRAIN_DEV__.game.audio.musicTrack")
            page.evaluate("() => window.__TRAIN_DEV__.game.audio.setMusicTrack('menu')")
            page.wait_for_timeout(500)
            track_menu = page.evaluate("() => window.__TRAIN_DEV__.game.audio.musicTrack")
            check("Audio: menu/night/rain/fog track switching", track_night == "night" and track_rain == "rain" and track_fog == "fog" and track_menu == "menu", f"{track_night}/{track_rain}/{track_fog}/{track_menu}")

            cab_hud = page.evaluate("""() => ({
              left: getComputedStyle(document.querySelector('.hud-side-left')).display,
              right: getComputedStyle(document.querySelector('.hud-side-right')).display,
              doors: getComputedStyle(document.getElementById('doorsPanel')).display,
              physical: document.getElementById('hud').classList.contains('cab-view'),
            })""")
            check("cab HUD: dashboard unobstructed", cab_hud["physical"] and cab_hud["left"] == "none" and cab_hud["right"] == "none" and cab_hud["doors"] == "none", str(cab_hud))
            lights = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game, t=g.train;
              const a = t.headlightsOn;
              const b = g.toggleHeadlights();
              t.updateVisual(0);
              const intensity = t.headlight.intensity;
              const c = g.toggleWipers();
              const wipers = t.wipersOn;
              g.toggleHeadlights(); g.toggleWipers();
              return {a, b, intensity, c, wipers};
            }""")
            check("cab: headlights and wipers are operable", lights["a"] and not lights["b"] and lights["intensity"] == 0 and lights["c"] and lights["wipers"], str(lights))
            cab_light = page.evaluate("""() => { const t=window.__TRAIN_DEV__.train; const levels=[]; for (let i=0;i<3;i++) levels.push(t.cycleCabLight()); return {levels, cab:t.cabLight.intensity, console:t.consoleLight.intensity}; }""")
            check("cab: three-step interior lighting", cab_light["levels"] == [0, 1, 2] and cab_light["cab"] > 0 and cab_light["console"] > 0, str(cab_light))
            panto = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game, t=g.train;
              const a = t.pantographOn;
              g.togglePantograph();
              const b = t.pantographOn, visible = t.pantograph?.visible;
              g.togglePantograph();
              return {a, b, visible, c:t.pantographOn};
            }""")
            check("cab: pantograph raises and lowers", panto["a"] and not panto["b"] and panto["visible"] is False and panto["c"], str(panto))
            switch_test = page.evaluate("""() => { const t=window.__TRAIN_DEV__.train; const btn=document.querySelector('[data-cab-switch="headlights"]');
              const before = t.headlightsOn;
              btn.click();
              const off = t.headlightsOn, offActive = btn.classList.contains('active');
              btn.click();
              return {before, off, offActive, on:t.headlightsOn, active:btn.classList.contains('active')};
            }""")
            check("cab: switch strip toggles headlights", switch_test["before"] and not switch_test["off"] and not switch_test["offActive"] and switch_test["on"] and switch_test["active"], str(switch_test))
            station_info = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const d=g.inspectStation(2); return {name:d.name, visible:!document.getElementById('stationInfo').classList.contains('hidden'), text:document.getElementById('stationInfo').textContent}; }""")
            check("HUD: station map opens info card", station_info["name"] == "云岭" and station_info["visible"] and "距本车" in station_info["text"], str(station_info))
            js_click(page, '[data-close="stationInfo"]')
            notch = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game, tr=g.train;
              document.querySelector('#tractionNotches i:nth-child(4)').click();
              document.querySelector('#brakeNotches i:nth-child(3)').click();
              const out = {traction:tr.state.tractionNotch, brake:tr.state.brakeNotch};
              g.setNotchDirect('traction', 0); g.setNotchDirect('brake', 0);
              return out;
            }""")
            check("HUD: notch bars are clickable", notch["traction"] == 4 and notch["brake"] == 3, str(notch))
            tip = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const text=g.contextTip(); document.querySelector('[data-cab-switch="tip"]').click(); return {text, toast:document.getElementById('toasts').textContent}; }""")
            check("HUD: contextual driving tip", len(tip["text"]) >= 8 and "提示" in tip["toast"], str(tip))
            mission = page.evaluate("""() => ({tag:document.getElementById('missionTag').textContent, text:document.getElementById('missionText').textContent, hint:document.getElementById('missionHint').textContent})""")
            check("HUD: mission strip explains the current goal", len(mission["text"]) >= 4 and len(mission["hint"]) >= 6, str(mission))
            shunt_layout = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.ui.showShuntPanel(true); const hidden=getComputedStyle(document.querySelector('.cab-switches')).display === 'none'; const mode=document.getElementById('hud').classList.contains('shunt-mode'); g.ui.showShuntPanel(false); return {hidden, mode}; }""")
            check("HUD: shunt panel suppresses the switch strip", shunt_layout["hidden"] and shunt_layout["mode"], str(shunt_layout))

            reverser = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const before=g.train.state.reverser; const after=g.cycleReverser(); return {before, after}; }""")
            check("P3: reverser locked in passenger service", reverser["before"] == 1 and reverser["after"] == 1, str(reverser))

            # Timetable starts on first traction, not on menu click/cinematic
            page.evaluate("() => window.__TRAIN_DEV__.game.restart()")
            page.wait_for_timeout(350)
            dep0 = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {target:g.targetArrival, base:g.scheduleBase, clock:g.clockElapsed}; }")
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.train.changeTraction(1); g.update(1/60); }")
            page.wait_for_timeout(200)
            dep1 = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {target:g.targetArrival, base:g.scheduleBase, clock:g.clockElapsed}; }")
            check("P1: timetable starts on first traction", dep0["target"] is None and dep0["base"] is None and dep1["target"] is not None and dep1["base"] is not None and dep1["target"] - dep1["base"] >= 60, f"{dep0} -> {dep1}")
            page.evaluate("() => window.__TRAIN_DEV__.game.restart()")
            page.wait_for_timeout(350)

            guide = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train; const st=d.route.stations[1]; tr.state.s=st.stopS-420; tr.state.v=18; return g.guideData(); }""")
            check("P1: predicted brake distance", guide.get("visible") and guide.get("brakeDistance", 0) > 0, str(guide))
            cues = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
              g.restart();
              const st = d.route.stations[1];
              tr.state.s = st.stopS - 180; tr.state.v = 0; g.update(0.1);
              const one = g.stopCueStage;
              tr.state.s = st.stopS - 40; g.update(0.1);
              return {one, stage:g.stopCueStage};
            }""")
            check("P1: stop cue thresholds", cues["one"] >= 1 and cues["stage"] >= 3, str(cues))

            # P1 passenger demand and dynamic dwell
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.restart(); }")
            page.wait_for_timeout(400)
            page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
              const st=d.route.stations[1]; tr.reset({s:st.stopS, doorsOpen:false, speed:0}); tr.state.s=st.stopS;
              g.arriveAtTarget(); }""")
            page.wait_for_timeout(400)
            p1 = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game; const a=g.arrivedThisStop ?? {};
              return {mode:g.mode, boarding:a.boarding, alighting:a.alighting, satisfaction:a.satisfaction,
                minDwell:g.doorsMinDwell, schedule:g.scheduleArrivals?.length, target:g.targetArrival}; }""")
            check("P1: passenger demand/dynamic dwell", p1["mode"] == "doors" and (p1["boarding"] or 0) > 0 and (p1["minDwell"] or 0) > 6 and 0 <= (p1["satisfaction"] or -1) <= 100 and p1["schedule"] == 6, str(p1))
            p1mass = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const t=g.train; return {passengers:g.onboardPassengers, loadKg:t.passengerMassKg, massKg:t.massKg, baseKg:t.massKg-t.passengerMassKg}; }""")
            check("P1: passenger load changes train mass", p1mass["passengers"] > 0 and p1mass["loadKg"] > 0 and p1mass["massKg"] > p1mass["baseKg"], str(p1mass))
            obstruction = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              if (!g.train.state.doorsOpen) g.toggleDoors();
              const before = g.clockElapsed;
              const ok = g.triggerDoorObstruction();
              const delay = g.clockElapsed - before;
              g.toggleDoors();
              return {ok, delay, doors:g.train.state.doorsOpen, count:g.doorObstructions, mode:g.mode, cooldown:g.doorObstructionCooldown > g.clockElapsed, penalty:g.incidentPenalty};
            }""")
            check("P1: door obstruction reopens and penalizes", obstruction["ok"] and obstruction["delay"] == 5 and obstruction["doors"] and obstruction["count"] == 1 and obstruction["mode"] == "doors" and obstruction["cooldown"] and obstruction["penalty"] >= 3, str(obstruction))
            alight = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {mesh:!!w.alightBodiesMesh, count:w.alightBodiesMesh?.count ?? 0, agents:w.alightAgents?.length ?? 0}; }""")
            alight_api = page.evaluate("() => typeof window.__TRAIN_DEV__.world.setAlightingDemand === 'function'")
            check("P1: alighting flow is demand-driven", alight["mesh"] and alight["count"] >= 50 and alight["agents"] >= 50 and alight_api, str(alight))
            crowd = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {seated:w.seatedAgents?.length ?? 0, seatedMeshes:w.seatedHumanMeshes?.length ?? 0, luggage:w.luggageMesh?.count ?? 0}; }""")
            check("crowd: seated passengers and luggage are populated", crowd["seated"] >= 30 and crowd["seatedMeshes"] == 4 and crowd["luggage"] >= 10, str(crowd))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.crowdGlbMeshes?.length >= 6", timeout=15000)
            glb_crowd = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {poses:w.crowdGlbMeshes.length, total:w.crowdGlbMeshes.reduce((n,m)=>n+m.count,0), fallbackVisible:w.passengerHumanMeshes?.[0]?.visible}; }""")
            check("crowd: CC0 posed human GLBs replace the fallback", glb_crowd["poses"] >= 12 and glb_crowd["total"] >= 90 and glb_crowd["fallbackVisible"] is False, str(glb_crowd))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabHeroes !== undefined", timeout=20000)
            fab_hero = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabHeroes?.length ?? 0, missing:!!window.__TRAIN_DEV__.world.fabHeroAssetMissing})""")
            check("crowd: optional Fab hero asset loads or falls back cleanly", fab_hero["count"] >= 2 or fab_hero["missing"], str(fab_hero))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabBenches?.length >= 6", timeout=20000)
            fab_bench = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabBenches?.length ?? 0})""")
            check("station: Fab bench replaces the plain bench silhouette", fab_bench["count"] >= 18, str(fab_bench))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabBins?.length >= 6", timeout=20000)
            fab_bin = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabBins?.length ?? 0})""")
            check("station: Fab trash bin replaces the cylinder bin", fab_bin["count"] >= 6, str(fab_bin))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabTrees !== undefined", timeout=20000)
            fab_tree = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabTrees?.length ?? 0, missing:!!window.__TRAIN_DEV__.world.fabTreeAssetMissing})""")
            check("world: optional Fab trees load or fall back cleanly", fab_tree["count"] >= 8 or fab_tree["missing"], str(fab_tree))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabLamps?.length >= 6", timeout=20000)
            fab_lamp = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabLamps?.length ?? 0})""")
            check("station: Fab street lamps add a detailed light post", fab_lamp["count"] >= 6, str(fab_lamp))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabRealTrees?.length >= 3", timeout=20000)
            real_trees = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabRealTrees?.length ?? 0})""")
            check("world: Fab realistic tree clusters sit beside the line", real_trees["count"] >= 3, str(real_trees))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabBikes?.length >= 6", timeout=20000)
            fab_bike = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabBikes?.length ?? 0})""")
            check("station: Fab bicycles replace the low-poly bike", fab_bike["count"] >= 6, str(fab_bike))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabVending !== undefined", timeout=20000)
            fab_vending = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabVending?.length ?? 0, missing:!!window.__TRAIN_DEV__.world.fabVendingAssetMissing})""")
            check("station: optional Fab vending machines load or fall back", fab_vending["count"] >= 6 or fab_vending["missing"], str(fab_vending))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabPlants?.length >= 12", timeout=20000)
            fab_plant = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabPlants?.length ?? 0})""")
            check("station: Fab potted plants dress the platform edge", fab_plant["count"] >= 12, str(fab_plant))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabSignals !== undefined", timeout=20000)
            fab_signal = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabSignals?.length ?? 0, missing:!!window.__TRAIN_DEV__.world.fabSignalAssetMissing})""")
            check("track: optional Fab signal posts load or fall back", fab_signal["count"] >= 6 or fab_signal["missing"], str(fab_signal))
            wall_tex = page.evaluate("""() => ({a:!!window.__TRAIN_DEV__.world.textures?.fabWallA, b:!!window.__TRAIN_DEV__.world.textures?.fabWallB})""")
            check("station: Fab concrete wall textures load", wall_tex["a"] and wall_tex["b"], str(wall_tex))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabGates?.length >= 6", timeout=20000)
            fab_gate = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabGates?.length ?? 0})""")
            check("station: Fab ticket gates mark each station entrance", fab_gate["count"] >= 6, str(fab_gate))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabLuggage?.length >= 12", timeout=20000)
            fab_luggage = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabLuggage?.length ?? 0})""")
            check("station: Fab suitcases replace the procedural luggage", fab_luggage["count"] >= 12, str(fab_luggage))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabClocks?.length >= 6", timeout=20000)
            fab_clock = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabClocks?.length ?? 0})""")
            check("station: Fab wooden clocks hang on each building", fab_clock["count"] >= 6, str(fab_clock))
            station_facade = page.evaluate("""() => ({ plaques:window.__TRAIN_DEV__.world.stationPlaques?.length ?? 0, awnings:window.__TRAIN_DEV__.world.stationAwningCount ?? 0 })""")
            check("station: name plaques mark each building", station_facade["plaques"] >= 6, str(station_facade))
            check("station: window awnings form the facade kit", station_facade["awnings"] >= 42, str(station_facade))
            station_entrance = page.evaluate("""() => ({ trims:window.__TRAIN_DEV__.world.stationDoorTrimCount ?? 0, lamps:window.__TRAIN_DEV__.world.stationEntranceLampCount ?? 0, gutters:window.__TRAIN_DEV__.world.stationCanopyTrimCount ?? 0 })""")
            check("station: entrance door frames are trimmed", station_entrance["trims"] >= 18, str(station_entrance))
            check("station: entrance lamps mark every door", station_entrance["lamps"] >= 6, str(station_entrance))
            check("station: entrance canopy gutters and downpipes", station_entrance["gutters"] >= 6, str(station_entrance))
            freight_yard = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {group:!!w.freightYardGroup, containers:w.freightContainerCount??0, gantry:!!w.freightGantry, warehouse:!!w.freightWarehouse, lights:w.freightLightCount??0}; }""")
            check("freight: Songgu yard has warehouse and gantry", freight_yard["group"] and freight_yard["warehouse"] and freight_yard["gantry"], str(freight_yard))
            check("freight: container stacks and floodlights", freight_yard["containers"] >= 12 and freight_yard["lights"] >= 3, str(freight_yard))
            yard_detail = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {marks:w.freightDockMarkCount??0, bollards:w.freightBollardCount??0, fence:w.freightFenceCount??0}; }""")
            check("freight: dock markings, bollards and fence", yard_detail["marks"] >= 5 and yard_detail["bollards"] >= 8 and yard_detail["fence"] >= 9, str(yard_detail))
            yard_staff = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {forklifts:w.freightForkliftCount??0, workers:w.freightWorkerCount??0, sign:!!w.freightYardSign}; }""")
            check("freight: forklifts, dock workers and yard sign", yard_staff["forklifts"] >= 2 and yard_staff["workers"] >= 3 and yard_staff["sign"], str(yard_staff))
            branch = page.evaluate("""() => { const b=window.__TRAIN_DEV__.world.branch; return {length:b?.length??0, rails:b?.railMeshes?.length??0, sleepers:b?.sleeperCount??0, terminus:!!b?.terminusGroup}; }""")
            check("branch: Songgu branch has track and terminus", branch["length"] > 300 and branch["rails"] >= 2 and branch["sleepers"] > 300 and branch["terminus"], str(branch))
            branch_stop = page.evaluate("""() => { const b=window.__TRAIN_DEV__.world.branch; return {canopy:!!b?.terminusCanopy, lamps:b?.terminusLampCount??0, sign:!!b?.terminusSign}; }""")
            check("branch: mine terminus has canopy, lamps and sign", branch_stop["canopy"] and branch_stop["lamps"] >= 6 and branch_stop["sign"], str(branch_stop))
            branch_life = page.evaluate("""() => { const b=window.__TRAIN_DEV__.world.branch; const t0=b.trainT; b.update(3); return {signals:b.signalCount??0, train:!!b.branchTrain, moved:b.trainT !== t0}; }""")
            check("branch: signals and branch freight train", branch_life["signals"] >= 3 and branch_life["train"] and branch_life["moved"], str(branch_life))
            branch_drive = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('branch'); g.startGame(); const r=g.train.route; const before=g.train.state.s; g.handleTouchAction('tractionUp'); g.update(2.0); return {mode:g.branchMode, length:r.length, before, after:g.train.state.s, speed:g.train.speedKmh, lineMode:g.ui.lineMode, dots:g.ui.stationDots?.length??0, labels:g.ui.stationDots?.map((dot)=>dot.station.name)??[]}; }""")
            check("branch: player train enters branch mode", branch_drive["mode"] and branch_drive["length"] > 300 and branch_drive["after"] > branch_drive["before"] and branch_drive["lineMode"] == "branch" and branch_drive["dots"] == 2 and "矿口" in branch_drive["labels"], str(branch_drive))
            branch_task = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('branch'); g.startGame(); const t=g.branchTask; g.train.state.s=t.targetS; g.train.state.v=0; g.update(0.1); g.update((t.cargo?.unloadSec ?? 6) + 0.2); return {complete:!!t.complete, score:t.result?.score ?? 0, credits:g.career.credits, ach:g.achievements.has('branch_runner'), cargo:t.cargo?.name, planned:t.plannedSec, delta:t.result?.delta}; }""")
            check("branch: mine-stop task completes and pays", branch_task["complete"] and branch_task["score"] > 0 and branch_task["credits"] >= 150 and branch_task["ach"] and branch_task["cargo"] and branch_task["planned"] >= 45, str(branch_task))
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('loop'); g.startGame(); }")
            junction = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.train.state.s=g.world.branch.startS; g.train.state.v=0; g.update(0.1); const near=g.junctionAvailable(); const entered=g.tryBranchJunction(); const inBranch=g.branchMode; g.train.state.s=0; g.train.state.v=0; const left=g.tryBranchJunction(); return {near, entered, inBranch, left, back:g.branchMode, s:g.train.state.s, start:g.world.branch.startS, lineMode:g.ui.lineMode}; }""")
            check("branch: junction switches into and out of the branch", junction["near"] and junction["entered"] and junction["inBranch"] and junction["left"] and not junction["back"] and abs(junction["s"] - junction["start"]) < 2 and junction["lineMode"] == "main", str(junction))
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('loop'); g.startGame(); }")
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabDoors !== undefined", timeout=20000)
            fab_door = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.fabDoors?.length ?? 0, missing:!!window.__TRAIN_DEV__.world.fabDoorAssetMissing})""")
            check("station: optional Fab entrance doors load or fall back", fab_door["count"] >= 6 or fab_door["missing"], str(fab_door))
            fab_lod = page.evaluate("""() => ({active:!!window.__TRAIN_DEV__.world.fabLodActive})""")
            check("fab: distant props are distance-culled", fab_lod["active"], str(fab_lod))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.seatedGlbMeshes?.length >= 2", timeout=15000)
            seated_glb = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {poses:w.seatedGlbMeshes.length, total:w.seatedGlbMeshes.reduce((n,m)=>n+m.count,0), fallbackVisible:w.seatedHumanMeshes?.[0]?.visible}; }""")
            check("crowd: bench passengers also use sitting GLBs", seated_glb["poses"] >= 4 and seated_glb["total"] >= 30 and seated_glb["fallbackVisible"] is False, str(seated_glb))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.alightGlbMeshes?.length >= 2", timeout=15000)
            alight_glb = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {poses:w.alightGlbMeshes.length, total:w.alightGlbMeshes.reduce((n,m)=>n+m.count,0), fallbackVisible:w.alightHumanMeshes?.[0]?.visible}; }""")
            check("crowd: alighting passengers use walking GLBs", alight_glb["poses"] >= 2 and alight_glb["total"] >= 50 and alight_glb["fallbackVisible"] is False, str(alight_glb))
            shadows = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.crowdShadowMesh?.count ?? 0})""")
            check("crowd: waiting passengers have contact shadows", shadows["count"] >= 90, str(shadows))
            station_detail = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {dots:w.tactileDotsMesh?.count ?? 0, luggage:w.luggageMesh?.count ?? 0}; }""")
            check("station: tactile paving and luggage details exist", station_detail["dots"] >= 2000 and station_detail["luggage"] >= 10, str(station_detail))
            surface_detail = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {seams:w.pavingSeamsMesh?.count ?? 0, drains:w.drainGratesMesh?.count ?? 0}; }""")
            check("station: paving seams and drain grates exist", surface_detail["seams"] >= 100 and surface_detail["drains"] >= 20, str(surface_detail))
            backpack = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {count:w.backpackMesh?.count ?? 0}; }""")
            check("crowd: some passengers carry backpacks", backpack["count"] >= 20, str(backpack))
            accessories = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {hats:w.hatMesh?.count ?? 0, phones:w.phoneMesh?.count ?? 0}; }""")
            check("crowd: hats and phones add passenger variety", accessories["hats"] >= 20 and accessories["phones"] >= 20, str(accessories))
            lighting = page.evaluate("""() => ({cones:window.__TRAIN_DEV__.world.stationLightCones?.length ?? 0})""")
            check("station: canopy lamps add soft light cones", lighting["cones"] >= 30, str(lighting))
            puddles = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; w.setWeather(true); const result={count:w.puddleMesh?.count ?? 0, visible:!!w.puddleMesh?.visible}; w.setWeather(false); return result; }""")
            check("station: rain adds reflective puddles", puddles["count"] >= 15 and puddles["visible"], str(puddles))
            birds = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.birdAgents?.length ?? 0})""")
            check("world: birds add life over the lake", birds["count"] >= 8, str(birds))
            vending = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.vendingMachines ?? 0})""")
            check("station: vending machines have lit product screens", vending["count"] >= 6, str(vending))
            leaves = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.leafMesh?.count ?? 0})""")
            check("station: autumn leaves scatter across platforms", leaves["count"] >= 200, str(leaves))
            sign_frames = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.stationSignFrames?.length ?? 0})""")
            check("station: name boards have metal frames", sign_frames["count"] >= 12, str(sign_frames))
            furniture = page.evaluate("""() => ({armrests:window.__TRAIN_DEV__.world.benchArmrests ?? 0, lids:window.__TRAIN_DEV__.world.binLids ?? 0})""")
            check("station: benches have armrests and bins have lids", furniture["armrests"] >= 30 and furniture["lids"] >= 6, str(furniture))
            windows = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.buildingWindows ?? 0})""")
            check("station: buildings have framed lit windows", windows["count"] >= 40, str(windows))
            brackets = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.stationSignBrackets?.length ?? 0})""")
            check("station: name boards hang from canopy brackets", brackets["count"] >= 20, str(brackets))
            seated_shadows = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.seatedShadowMesh?.count ?? 0})""")
            check("crowd: seated passengers have contact shadows", seated_shadows["count"] >= 30, str(seated_shadows))
            canopy_lights = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.canopyLights ?? 0})""")
            check("station: canopy underside has warm light strips", canopy_lights["count"] >= 6, str(canopy_lights))
            route_maps = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.routeMapPosters ?? 0})""")
            check("station: route-map posters mark the current station", route_maps["count"] >= 6, str(route_maps))
            map_glow = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.routeMapGlows ?? 0})""")
            check("station: route-map posters have a soft backlight", map_glow["count"] >= 6, str(map_glow))
            clock_halos = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.clockHalos ?? 0})""")
            check("station: clocks have a soft halo", clock_halos["count"] >= 6, str(clock_halos))
            platform_numbers = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.platformNumberSigns ?? 0})""")
            check("station: hanging platform number boards", platform_numbers["count"] >= 6, str(platform_numbers))
            flare = page.evaluate("""() => ({exists:!!window.__TRAIN_DEV__.world.sunFlare, visible:!!window.__TRAIN_DEV__.world.sunFlare?.visible})""")
            check("world: sun flare adds cinematic depth", flare["exists"] and flare["visible"], str(flare))
            catenary = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {insulators:w.catenaryInsulatorsMesh?.count ?? 0, weights:w.catenaryWeightsMesh?.count ?? 0}; }""")
            check("track: catenary has insulators and balance weights", catenary["insulators"] >= 20 and catenary["weights"] >= 10, str(catenary))
            wire_verts = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.catenaryWires?.geometry?.attributes?.position?.count ?? 0})""")
            check("track: catenary droppers are dense enough for close-up", wire_verts["count"] >= 8000, str(wire_verts))
            drainage = page.evaluate("""() => ({gutters:window.__TRAIN_DEV__.world.canopyGutters ?? 0, downpipes:window.__TRAIN_DEV__.world.downpipes ?? 0})""")
            check("station: canopy gutters and downpipes exist", drainage["gutters"] >= 6 and drainage["downpipes"] >= 12, str(drainage))
            doors = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.buildingDoors ?? 0})""")
            check("station: buildings have lit entrance doors", doors["count"] >= 6, str(doors))
            windscreens = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.windscreens ?? 0})""")
            check("station: glass windscreens shelter the platform", windscreens["count"] >= 18, str(windscreens))
            bike_racks = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.bikeRacks ?? 0})""")
            check("station: bicycle racks sit beside the platforms", bike_racks["count"] >= 18, str(bike_racks))
            bicycles = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.bicycles ?? 0})""")
            check("station: bicycles are parked in the racks", bicycles["count"] >= 6, str(bicycles))
            pigeons = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.pigeonAgents?.length ?? 0})""")
            check("station: pigeons peck around the platform", pigeons["count"] >= 30, str(pigeons))
            pigeon_shadows = page.evaluate("""() => ({count:window.__TRAIN_DEV__.world.pigeonShadowMesh?.count ?? 0})""")
            check("station: pigeons have contact shadows", pigeon_shadows["count"] >= 30, str(pigeon_shadows))
            ai_lights = page.evaluate("""() => ({beam:!!window.__TRAIN_DEV__.world.aiHeadlightBeam, lights:window.__TRAIN_DEV__.world.aiTrainLights ?? 0})""")
            check("network: AI train has headlight beam and tail lamps", ai_lights["beam"] and ai_lights["lights"] >= 4, str(ai_lights))
            page.wait_for_function("() => window.__TRAIN_DEV__.world.fabAiTrain !== undefined", timeout=20000)
            fab_ai = page.evaluate("""() => ({loaded:!!window.__TRAIN_DEV__.world.fabAiTrain})""")
            check("network: Fab Queensland EMU replaces the AI train body", fab_ai["loaded"], str(fab_ai))
            align = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
              g.restart();
              const st=d.route.stations[1]; tr.reset({s:st.stopS+15,doorsOpen:false,speed:0}); tr.state.s=st.stopS+15;
              g.arriveAtTarget();
              const a=g.arrivedThisStop ?? {};
              const note=document.getElementById('doorNote')?.textContent ?? '';
              g.restart();
              return {align:a.alignFactor, boarding:a.boarding, note};
            }""")
            check("P1: poor stop alignment limits boarding", align["align"] < 1 and align["boarding"] >= 0 and "受限" in align["note"], str(align))
            release = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
              g.restart();
              const st=d.route.stations[1]; tr.reset({s:st.stopS,doorsOpen:false,speed:0}); tr.state.s=st.stopS;
              g.arriveAtTarget();
              const closed=!tr.state.doorsOpen; const note=document.getElementById('doorNote')?.textContent ?? '';
              g.toggleDoors();
              const opened=tr.state.doorsOpen;
              g.restart();
              return {closed, opened, note};
            }""")
            check("P1: door release is manual before auto-open", release["closed"] and release["opened"] and "车门释放" in release["note"], str(release))
            overstay = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
              g.restart();
              const st=d.route.stations[1]; tr.reset({s:st.stopS,doorsOpen:false,speed:0}); tr.state.s=st.stopS;
              g.arriveAtTarget();
              g.dwellTime = g.doorsMinDwell + 20;
              const before = g.incidentPenalty ?? 0;
              g.closeDoorsAndDepart();
              const penalty = (g.incidentPenalty ?? 0) - before;
              g.restart();
              return {penalty};
            }""")
            check("P1: prolonged door opening incurs a service penalty", overstay["penalty"] > 0, str(overstay))
            comfort = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
              g.restart();
              const st=d.route.stations[1]; tr.reset({s:st.stopS,doorsOpen:false,speed:0}); tr.state.s=st.stopS; tr.state.maxJerk=8;
              g.arriveAtTarget();
              const a=g.arrivedThisStop ?? {};
              g.restart();
              return {penalty:a.comfortPenalty, jerk:a.segmentJerk, satisfaction:a.satisfaction};
            }""")
            check("P1: harsh acceleration penalises comfort", comfort["penalty"] > 0 and comfort["jerk"] >= 8 and 0 <= comfort["satisfaction"] <= 100, str(comfort))
            assist = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game, tr = d.train;
              g.restart();
              g.platformAssistExtra = 4;
              g.rainMode = true;
              const st = d.route.stations[1];
              tr.reset({s:st.stopS, doorsOpen:false, speed:0}); tr.state.s = st.stopS;
              g.arriveAtTarget();
              const a = g.arrivedThisStop ?? {};
              const out = {assist:a.assistExtra, rain:a.rainBoardingFactor, dwell:g.doorsMinDwell};
              g.restart();
              return out;
            }""")
            check("P1: platform assistance and rain extend dwell", assist["assist"] == 4 and assist["rain"] == 0.9 and assist["dwell"] >= 10, str(assist))
            page.evaluate("() => window.__TRAIN_DEV__.game.hideIncident?.(); window.__TRAIN_DEV__.game.restart();")
            page.wait_for_timeout(400)

            # Loop stop sequence
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.restart(); }")
            page.wait_for_timeout(500)
            for idx in [1, 2, 3, 4, 5, 0]:
                page.evaluate(
                    f"""() => {{ const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
                    const st=d.route.stations[{idx}];
                    tr.reset({{s:st.stopS, doorsOpen:false, speed:0}}); tr.state.s=st.stopS;
                    g.arriveAtTarget(); g.dwellTime=99; }}"""
                )
                page.wait_for_timeout(120)
                page.evaluate("() => window.__TRAIN_DEV__.game.closeDoorsAndDepart()")
                page.wait_for_timeout(160)
            page.wait_for_timeout(1500)
            loop = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, score:document.getElementById('resultScore').textContent})")
            check("loop: reaches results", loop["mode"] == "results", str(loop))
            check("loop: scores out of 600", "/ 600" in loop["score"], loop["score"])

            # Express scenario
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('express'); g.startGame(); }")
            page.wait_for_timeout(500)
            express = page.evaluate("() => ({target:window.__TRAIN_DEV__.game.targetStation.name, seq:window.__TRAIN_DEV__.game.stopSequence.join(',')})")
            check("express: target is Songgu", express["target"] == "松谷", str(express))
            page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
              const st=d.route.stations[5]; tr.reset({s:st.stopS,doorsOpen:false,speed:0}); tr.state.s=st.stopS;
              g.arriveAtTarget(); g.dwellTime=99; }""")
            page.wait_for_timeout(250)
            page.evaluate("() => window.__TRAIN_DEV__.game.closeDoorsAndDepart()")
            page.wait_for_timeout(250)
            express2 = page.evaluate("() => ({target:window.__TRAIN_DEV__.game.targetStation.name, cursor:window.__TRAIN_DEV__.game.stopCursor})")
            check("express: returns to Qingchuan", express2["target"] == "青川" and express2["cursor"] == 1, str(express2))

            # Save / continue
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.pause(); }")
            page.wait_for_timeout(300)
            page.evaluate("() => window.__TRAIN_DEV__.game.toMenu()")
            page.wait_for_timeout(400)
            check("save: continue button shown", page.is_visible("#continueBtn"))
            page.reload(wait_until="load", timeout=90000)
            page.wait_for_selector("#menu:not(.hidden)", state="visible", timeout=35000)
            page.wait_for_timeout(500)
            check("save: continue survives reload", page.is_visible("#continueBtn"))
            js_click(page, "#continueBtn")
            page.wait_for_timeout(1000)
            restored = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, cab:document.getElementById('hud').classList.contains('cab-view')})")
            check("save: restores running cab", restored["mode"] == "running" and restored["cab"], str(restored))

            # Rain scenario
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.toMenu(); g.selectScenario('rain'); g.startGame(); }")
            page.wait_for_timeout(500)
            rain = page.evaluate("() => ({rain:window.__TRAIN_DEV__.game.rainMode, weather:document.getElementById('pauseWeatherBtn').textContent, music:window.__TRAIN_DEV__.game.audio.desiredMusicTrack})")
            check("rain: wet-rail scenario active", rain["rain"] and "雨" in rain["weather"] and rain["music"] == "rain", str(rain))
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.world.setWeather(true); g.update(0.1); }")
            crowd = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; return {umbrella:!!w.passengerUmbrellasMesh, count:w.passengerUmbrellasMesh?.count ?? 0, visible:!!w.passengerUmbrellasMesh?.visible}; }""")
            check("rain: station crowd has instanced umbrellas", crowd["umbrella"] and crowd["count"] > 50 and crowd["visible"], str(crowd))

            # Night scenario and photo mode
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.toMenu(); g.selectScenario('night'); g.startGame(); }")
            page.wait_for_timeout(500)
            night = page.evaluate("() => { const d=window.__TRAIN_DEV__, g=d.game; return {night:g.scenarioId==='night', clock:document.getElementById('hudClock').textContent, moon:d.world.nightMode}; }")
            check("night: 21:40 night scene", night["night"] and night["clock"].startswith("21:40") and night["moon"], str(night))
            page.keyboard.press("c")
            page.wait_for_timeout(500)
            photo = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, photo:!document.getElementById('photoHud').classList.contains('hidden')})")
            check("photo: enters photo mode", photo["mode"] == "photo" and photo["photo"], str(photo))
            page.keyboard.press("c")
            page.wait_for_timeout(400)
            photo2 = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, hud:!document.getElementById('hud').classList.contains('hidden')})")
            check("photo: exits to cab HUD", photo2["mode"] == "running" and photo2["hud"], str(photo2))
            page.evaluate("window.__TRAIN_DEV__.setView('saloon'); window.__TRAIN_DEV__.refreshCamera()")
            saloon = page.evaluate("""() => { const T=window.__TRAIN_DEV__; return {dist:T.camera.position.distanceTo(T.train.root.position), high:T.train.highSpec.group.visible, cab:document.getElementById('hud').classList.contains('cab-view')}; }""")
            check("camera: saloon view sits inside the high-spec carriage", saloon["dist"] > 5 and saloon["dist"] < 30 and saloon["high"] and not saloon["cab"], str(saloon))
            saloon_people = page.evaluate("""() => { const t=window.__TRAIN_DEV__.train; t.setPassengerLoad(120); const r={occ:t.saloonOccupancy, group:t.saloonGroup?.visible, bodies:t.saloonBodies?.visible, heads:t.saloonHeads?.visible}; t.setPassengerLoad(0); return r; }""")
            check("camera: saloon seats show onboard passengers", saloon_people["occ"] > 0 and saloon_people["group"] and saloon_people["bodies"] and saloon_people["heads"], str(saloon_people))
            strips = page.evaluate("""() => ({count:window.__TRAIN_DEV__.train.saloonLightStrips?.length ?? 0})""")
            check("saloon: warm ceiling light strips", strips["count"] >= 6, str(strips))
            saloon_furniture = page.evaluate("""() => { const t=window.__TRAIN_DEV__.train; return {rails:t.saloonHandrailCount??0, overhead:!!t.saloonOverheadRails, racks:t.saloonRackCount??0, headrests:t.saloonHeadrestCount??0, seats:t.saloonSeats?.length??0, carpet:!!t.saloonAisleCarpet}; }""")
            check("saloon: aisle rails and luggage racks", saloon_furniture["rails"] >= 7 and saloon_furniture["overhead"] and saloon_furniture["racks"] >= 2, str(saloon_furniture))
            check("saloon: every seat has a headrest cover", saloon_furniture["headrests"] == saloon_furniture["seats"] and saloon_furniture["seats"] >= 40 and saloon_furniture["carpet"], str(saloon_furniture))
            saloon_doors = page.evaluate("""() => { const t=window.__TRAIN_DEV__.train; return {emergency:t.saloonEmergencyCount??0, handles:t.saloonDoorHandleCount??0, gangways:t.saloonGangwayCount??0, thresholds:!!t.saloonThresholds}; }""")
            check("saloon: door handles and emergency cabinets", saloon_doors["emergency"] >= 8 and saloon_doors["handles"] >= 8 and saloon_doors["thresholds"], str(saloon_doors))
            check("saloon: gangway portals at car ends", saloon_doors["gangways"] >= 3, str(saloon_doors))
            saloon_info = page.evaluate("""() => { const t=window.__TRAIN_DEV__.train; return {posters:t.saloonPosterCount??0, map:!!t.saloonRouteMap}; }""")
            check("saloon: safety posters and route map", saloon_info["posters"] >= 6 and saloon_info["map"], str(saloon_info))
            saloon_lod = page.evaluate("""() => { const t=window.__TRAIN_DEV__.train; t.setViewDistance(500); const far=t.saloonDetailVisible; t.setViewDistance(20); return {far, near:t.saloonDetailVisible}; }""")
            check("saloon: interior detail LOD switches with distance", not saloon_lod["far"] and saloon_lod["near"], str(saloon_lod))
            page.wait_for_function("() => window.__TRAIN_DEV__.train.fabSaloonHero !== null || window.__TRAIN_DEV__.train.fabSaloonHeroMissing", timeout=20000)
            saloon_hero = page.evaluate("""() => ({loaded:!!window.__TRAIN_DEV__.train.fabSaloonHero, missing:!!window.__TRAIN_DEV__.train.fabSaloonHeroMissing})""")
            check("saloon: optional Fab hero passenger loads or falls back", saloon_hero["loaded"] or saloon_hero["missing"], str(saloon_hero))
            page.wait_for_function("() => window.__TRAIN_DEV__.train.fabSaloonLuggage?.length >= 2", timeout=20000)
            saloon_bags = page.evaluate("""() => ({count:window.__TRAIN_DEV__.train.fabSaloonLuggage?.length ?? 0})""")
            check("saloon: Fab suitcases dress the aisle", saloon_bags["count"] >= 2, str(saloon_bags))
            saloon_detail = page.evaluate("""() => ({hairs:window.__TRAIN_DEV__.train.saloonHairs?.count ?? 0})""")
            check("saloon: seated passengers include hair layers", saloon_detail["hairs"] >= 40, str(saloon_detail))
            page.evaluate("window.__TRAIN_DEV__.setView('cab')")

            # P2 dispatch incident
            incident = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game; const before=g.clockElapsed;
              const ok=g.triggerIncident('signal'); return {ok, mode:g.mode, options:document.querySelectorAll('#incidentModal .incident-option').length, before}; }""")
            page.wait_for_timeout(250)
            check("P2: dispatch incident opens", incident["ok"] and incident["mode"] == "incident" and incident["options"] == 2, str(incident))
            js_click(page, "#incidentModal .incident-option")
            page.wait_for_timeout(350)
            incident2 = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {mode:g.mode, modal:!document.getElementById('incidentModal').classList.contains('hidden'), clock:g.clockElapsed, penalty:g.incidentPenalty, history:g.incidentHistory?.length ?? 0}; }""")
            check("P2: choice applies delay/consequence", incident2["mode"] in ("running", "doors") and not incident2["modal"] and incident2["clock"] > incident["before"], str(incident2))
            check("P2: incident history records choice", incident2["history"] >= 1, str(incident2))

            # P2 choices must change train state, not only text
            p2fx = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.incidentUsed=false; g.triggerIncident('traction'); g.resolveIncident(0); const derate=g.derateUntil > g.clockElapsed && g.train.tractionFactor < 1; g.incidentUsed=false; g.triggerIncident('signal'); g.resolveIncident(1); return {derate, limit:g.effectiveLimit(), until:g.incidentLimitUntil}; }""")
            check("P2: incident choices change train state", p2fx["derate"] and p2fx["limit"] == 40 and p2fx["until"] > 0, str(p2fx))
            p2new = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.incidentUsed = false; g.incident = null; g.mode = 'running';
              g.triggerIncident('catenary'); g.resolveIncident(0);
              const cut = g.tractionCutUntil > g.clockElapsed;
              g.update(1 / 60);
              const cutFactor = g.train.tractionFactor;
              g.incidentUsed = false; g.incident = null; g.mode = 'running';
              g.train.state.v = 20;
              g.triggerIncident('slip'); g.resolveIncident(1);
              const vAfter = g.train.state.v;
              g.incidentUsed = false; g.incident = null; g.mode = 'doors';
              g.triggerIncident('door'); g.resolveIncident(1);
              const cap = g.doorCapacityPenalty;
              g.mode = 'running';
              return {cut, cutFactor, vAfter, cap};
            }""")
            check("P2: catenary cuts traction", p2new["cut"] and p2new["cutFactor"] == 0, str(p2new))
            check("P2: wheel slip costs speed", p2new["vAfter"] < 20 - 10 / 3.6, str(p2new))
            check("P2: door isolation reduces capacity", p2new["cap"] == 40, str(p2new))
            recover = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.incidentUsed = false; g.incident = null; g.mode = 'running';
              g.triggerIncident('catenary'); g.resolveIncident(0);
              const cut = g.tractionCutUntil > g.clockElapsed;
              const tractionOk = g.recoverFault();
              const tractionAfter = g.tractionCutUntil;
              g.incidentUsed = false; g.incident = null; g.mode = 'doors'; g.train.setDoors(true);
              g.triggerIncident('door'); g.resolveIncident(1);
              const cap = g.doorCapacityPenalty;
              const doorOk = g.recoverFault();
              const doorAfter = g.doorCapacityPenalty;
              g.mode = 'running';
              return {cut, tractionOk, tractionAfter, factor:g.train.tractionFactor, cap, doorOk, doorAfter};
            }""")
            check("P2: fault recovery clears traction and door faults", recover["cut"] and recover["tractionOk"] and recover["tractionAfter"] == 0 and recover["factor"] == 1 and recover["cap"] == 40 and recover["doorOk"] and recover["doorAfter"] == 0, str(recover))
            rescue = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game;
              g.mode = 'running'; g.incidentUsed = false; g.incident = null; g.train.state.v = 0;
              const before = g.clockElapsed;
              const ok = g.requestRescue();
              const mode = g.mode, options = document.querySelectorAll('#incidentModal .incident-option').length;
              g.resolveIncident(1);
              return {ok, mode, options, delay:g.clockElapsed - before, history:g.incidentHistory.at(-1)?.key};
            }""")
            check("P2: rescue request has choices and consequences", rescue["ok"] and rescue["mode"] == "incident" and rescue["options"] == 2 and rescue["delay"] >= 89.5 and rescue["history"] == "rescue", str(rescue))
            apology = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game;
              g.mode = 'running'; g.incidentSatisfactionPenalty = 10; g.apologyCooldownUntil = 0; g.apologyBonus = 0;
              const ok = g.broadcastApology();
              const after = g.incidentSatisfactionPenalty;
              const again = g.broadcastApology();
              return {ok, after, again, cooldown:g.apologyCooldownUntil > g.clockElapsed};
            }""")
            check("P2: apology broadcast reduces satisfaction penalty", apology["ok"] and apology["after"] == 4 and not apology["again"] and apology["cooldown"], str(apology))
            narrative = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.incidentUsed = false;
              g.incident = null;
              const before = g.incidentPenalty;
              const ok = g.triggerIncident('wheelchair');
              const title = document.getElementById('incidentTitle').textContent;
              const options = document.querySelectorAll('#incidentModal .incident-option').length;
              g.resolveIncident(0);
              return {ok, title, options, penalty: g.incidentPenalty - before, mode: g.mode};
            }""")
            check("P2: narrative service incidents add choices", narrative["ok"] and "轮椅" in narrative["title"] and narrative["options"] == 2 and narrative["mode"] in ("running", "doors"), str(narrative))

            # P3 shunting scenario
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('shunt'); g.startGame(); }")
            page.wait_for_timeout(600)
            shunt0 = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game; return {
              scenario:g.scenarioId, mode:g.mode, phase:g.shuntState?.phase, wagon:!!d.world.shuntWagon?.visible,
              panel:!document.getElementById('shuntPanel').classList.contains('hidden'), limit:document.getElementById('limitSign').textContent }; }""")
            check("P3: shunting task starts", shunt0["scenario"] == "shunt" and shunt0["phase"] == "approach" and shunt0["wagon"] and shunt0["panel"] and shunt0["limit"] == "15", str(shunt0))
            shunt_guide = page.evaluate("""() => ({ steps:document.querySelectorAll('#shuntGuide span').length, active:document.querySelector('#shuntGuide span.active b')?.textContent ?? '', text:document.getElementById('shuntInstruction').textContent })""")
            check("P3: shunt panel shows the six-step guide", shunt_guide["steps"] == 6 and shunt_guide["active"] == '01 挂车' and "距车钩" in shunt_guide["text"], str(shunt_guide))
            shunt_rev = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const a=g.cycleReverser(); const b=g.cycleReverser(); const c=g.cycleReverser(); return {a,b,c}; }""")
            check("P3: reverser available in shunting", shunt_rev["a"] == 0 and shunt_rev["b"] == -1 and shunt_rev["c"] == 1, str(shunt_rev))
            reverse = page.evaluate("""() => { const tr=window.__TRAIN_DEV__.train; tr.state.v=0; tr.state.tractionNotch=2; tr.state.brakeNotch=0;
              tr.state.reverser=-1; tr.state.direction=-1; const s0=tr.state.s;
              for (let i=0;i<240;i++) tr.physicsStep(1/60);
              return {s0, s1:tr.state.s, v:tr.state.v}; }""")
            check("P3: reverser moves train backward", reverse["s1"] < reverse["s0"] and reverse["v"] > 0, str(reverse))
            page.evaluate("() => { const T=window.__TRAIN_DEV__; T.setView('cab'); T.game.train.state.reverser=-1; T.game.train.state.direction=-1; T.refreshCamera(); }")
            rev_cam = page.evaluate("""() => { const T=window.__TRAIN_DEV__; const p=T.train.root.position; const c=T.camera.position; return {dy:+(c.y-p.y).toFixed(1), dist:+Math.hypot(c.x-p.x,c.z-p.z).toFixed(1)}; }""")
            check("P3: reversing uses a raised side camera", rev_cam["dy"] > 5 and rev_cam["dist"] > 10, str(rev_cam))
            page.evaluate("() => { const T=window.__TRAIN_DEV__; T.game.train.state.reverser=1; T.game.train.state.direction=1; T.refreshCamera(); }")
            geometry = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const s=g.shuntState; return {wagonS:s.wagonS, couplingS:s.couplingS, pushTargetS:s.pushTargetS, stopS:s.station.stopS, pushSpan:s.pushTargetS-s.couplingS}; }""")
            check("P3: push target aligns the wagon with the stop mark", abs((geometry["pushTargetS"] + 6) - geometry["stopS"]) < 0.6 and geometry["pushSpan"] > 20, str(geometry))
            overshoot = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.selectScenario('shunt'); g.startGame();
              const sh = g.shuntState;
              sh.phase = 'push'; sh.hoseConnected = true; sh.coupled = true; sh.collisionRecorded = false;
              const tr = g.train;
              tr.state.s = sh.pushTargetS + 5; tr.state.v = 1;
              let error = null;
              try { g.updateShunt(0.1); } catch (e) { error = String(e); }
              return { error, collisions: sh.collisions, damage: sh.cargoDamage, v: tr.state.v };
            }""")
            check("P3: overshooting the mark records a collision without crashing", not overshoot["error"] and overshoot["collisions"] == 1 and overshoot["damage"] > 0 and overshoot["v"] <= 0.25, str(overshoot))
            page.evaluate("""() => { const g=window.__TRAIN_DEV__.game, tr=g.train; tr.state.s=g.shuntState.couplingS-0.2; tr.state.v=0; g.updateShunt(0.1); g.connectBrakeHose();
              tr.state.reverser=-1; tr.state.direction=-1; tr.state.s=g.shuntState.couplingS-36; g.updateShunt(0.1);
              tr.state.reverser=1; tr.state.direction=1; tr.state.s=g.shuntState.pushTargetS; tr.state.v=0; g.updateShunt(0.1);
              tr.state.brakeNotch=3; tr.state.v=0; g.updateShunt(3.2); g.uncoupleShunt(); }""")
            page.wait_for_timeout(800)
            shunt1 = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, grade:document.getElementById('resultGrade').textContent, score:document.getElementById('resultScore').textContent})")
            check("P3: couple/pull/push/brake-test completes", shunt1["mode"] == "results" and "/ 100" in shunt1["score"], str(shunt1))
            shunt_career = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {credits:g.career.credits, xp:g.career.xp, summary:document.getElementById('resultCareer').textContent, cue:g.audio.lastCue}; }""")
            check("P3: shunting pays career credits/XP", shunt_career["credits"] > 0 and shunt_career["xp"] > 0 and "调车结算" in shunt_career["summary"] and "success" in (shunt_career["cue"] or ""), str(shunt_career))
            cargo = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game, tr = d.train;
              g.selectScenario('shunt'); g.startGame();
              const s = g.shuntState;
              tr.state.s = s.couplingS - 0.2; tr.state.v = 1.1;
              g.updateShunt(0.1);
              return {cargo:s.cargoDamage, impact:s.impactPenalty, phase:s.phase, maxImpact:s.maxImpact};
            }""")
            check("P3: hard coupling damages cargo", cargo["cargo"] > 0 and cargo["impact"] > 0 and cargo["phase"] == "hose", str(cargo))
            hose = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game, tr = d.train;
              g.selectScenario('shunt'); g.startGame();
              const s = g.shuntState;
              tr.state.s = s.couplingS - 0.2; tr.state.v = 0.2;
              g.updateShunt(0.1);
              const phase1 = s.phase;
              const connected = g.connectBrakeHose();
              return {phase1, connected, phase2:s.phase, hoseConnected:s.hoseConnected};
            }""")
            check("P3: brake hose connection step", hose["phase1"] == "hose" and hose["connected"] and hose["phase2"] == "pull" and hose["hoseConnected"], str(hose))
            freight_load = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.train.state.v=0; const started=g.loadFreight(); g.updateShunt((g.shuntState.loadDuration ?? 8) + 0.2); const s=g.shuntState; return {started, loaded:s.loaded, bonus:s.loadingBonus, contract:s.freightContract?.bonus}; }""")
            check("P3: freight loading adds a contract bonus", freight_load["started"] and freight_load["loaded"] and freight_load["bonus"] >= 80 and freight_load["contract"] >= 180, str(freight_load))
            cargo_profile = page.evaluate("""() => { const s=window.__TRAIN_DEV__.game.shuntState; return {name:s.cargo.name, load:s.loadDuration, unload:s.unloadDuration, limit:s.cargo.impactLimit}; }""")
            check("freight: each cargo defines handling duration and impact limit", cargo_profile["load"] >= 8 and cargo_profile["unload"] >= 6 and cargo_profile["limit"] > 0, str(cargo_profile))
            dock_state = page.evaluate("""() => { const s=window.__TRAIN_DEV__.game.shuntState; return {dock:s.dock, queue:s.queue, crane:s.craneBusy, load:s.loadDuration}; }""")
            check("freight: dock assignment and crane queue are visible", dock_state["dock"] >= 1 and dock_state["queue"] >= 0 and not dock_state["crane"] and dock_state["load"] >= 8, str(dock_state))
            freight_unload = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.train.state.v=0; const started=g.unloadFreight(); g.updateShunt((g.shuntState.unloadDuration ?? 6) + 0.2); const s=g.shuntState; return {started, unloaded:s.unloaded, bonus:s.unloadingBonus, contract:s.freightContract?.bonus, delivered:s.freightContract?.delivered, ach:g.achievements.has('freight_loader')}; }""")
            check("P3: freight unloading completes the delivery", freight_unload["started"] and freight_unload["unloaded"] and freight_unload["bonus"] >= 120 and freight_unload["contract"] >= 300 and freight_unload["delivered"] and freight_unload["ach"], str(freight_unload))
            load_hud = page.evaluate("""() => ({ load:document.getElementById('shuntLoaded')?.textContent, deliver:document.getElementById('shuntDelivered')?.textContent })""")
            check("freight: shunt HUD shows loaded and delivered state", load_hud["load"] == '已装' and load_hud["deliver"] == '已交付', str(load_hud))
            contract_hud = page.evaluate("""() => ({ base:document.getElementById('shuntBaseFreight')?.textContent, load:document.getElementById('shuntLoadBonus')?.textContent, unload:document.getElementById('shuntUnloadBonus')?.textContent, estimated:document.getElementById('shuntEstimated')?.textContent })""")
            contract_text = " ".join(str(contract_hud.get(k, "")) for k in ("base", "load", "unload", "estimated"))
            check("freight: contract panel shows freight and bonuses", all(str(contract_hud.get(k, "")).startswith("¥") for k in ("base", "load", "unload", "estimated")), contract_text)
            crane = page.evaluate("""() => { const w=window.__TRAIN_DEV__.world; if(!w.freightTrolley) return {exists:false}; const p=w.freightTrolley.position; const before=[p.x,p.y,p.z]; w.animateFreightLoading(0.25); const after=[p.x,p.y,p.z]; return {exists:true, moved:Math.hypot(after[0]-before[0],after[2]-before[2])>0.05}; }""")
            check("freight: gantry trolley animates with loading", crane["exists"] and crane["moved"], str(crane))
            mass = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game, tr = d.train;
              g.selectScenario('shunt'); g.startGame();
              const base = tr.massKg;
              tr.state.s = g.shuntState.couplingS - 0.2; tr.state.v = 0;
              g.updateShunt(0.1);
              const coupled = tr.massKg, attached = tr.attachedMassKg;
              const cargoMass = g.shuntState.cargo.massKg;
              g.shuntState.phase = 'uncouple';
              g.uncoupleShunt();
              return {base, coupled, attached, cargoMass, released:tr.massKg};
            }""")
            check("P3: coupled wagon adds mass", mass["coupled"] > mass["base"] and mass["attached"] == mass["cargoMass"] and mass["released"] == mass["base"], str(mass))
            cargo_types = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game;
              const types = [];
              for (let i = 0; i < 3; i++) {
                g.selectScenario('shunt'); g.startGame();
                const s = g.shuntState;
                types.push({name:s.cargo.name, mass:s.cargo.massKg, limit:s.cargo.damageLimit});
              }
              return types;
            }""")
            check("P3: freight cargo types rotate", len({t["name"] for t in cargo_types}) == 3 and {t["mass"] for t in cargo_types} == {20000, 35000, 45000}, str(cargo_types))
            freight = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game;
              g.selectScenario('shunt'); g.startGame();
              let s = g.shuntState;
              s.cargoDamage = 0; s.collisions = 0; s.startTime = g.clockElapsed - 60; s.phase = 'uncouple';
              g.uncoupleShunt();
              const met = document.getElementById('resultCareer').textContent;
              const badge = g.achievements.has('freight_delivery');
              g.selectScenario('shunt'); g.startGame();
              s = g.shuntState;
              s.cargoDamage = 50; s.collisions = 1; s.startTime = g.clockElapsed - 60; s.phase = 'uncouple';
              g.uncoupleShunt();
              const fail = document.getElementById('resultCareer').textContent;
              return {met, fail, badge};
            }""")
            check("P3: freight contract rewards undamaged delivery", "货运合同" in freight["met"] and "达成" in freight["met"] and "未达成" in freight["fail"] and freight["badge"], str(freight))
            siding = page.evaluate("""() => { const s=window.__TRAIN_DEV__.world.siding; return {start:s?.sStart, end:s?.sEnd, sleepers:s?.sleeperCount, offset:s?.offset, buffer:!!s?.buffer}; }""")
            check("P3: Songgu freight siding is built", siding["sleepers"] > 100 and siding["end"] > siding["start"] and siding["buffer"] and abs(siding["offset"]) > 3, str(siding))

            # P4 AI network and dispatch
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('loop'); g.startGame(); }")
            page.wait_for_timeout(600)
            p4a = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game; return {
              ai:!!d.world.aiTrain?.visible, aiS:g.aiTrain?.s, platform:document.getElementById('nextStationLabel').textContent,
              event:g.networkEventUsed }; }""")
            check("P4: AI train and platform assignment", p4a["ai"] and "1站台" in p4a["platform"], str(p4a))
            ai_stop = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game;
              const st = d.route.stations[2];
              g.aiTrain.s = d.route.wrapS(st.stopS - 0.5);
              g.aiTrain.speed = 12; g.aiTrain.dwell = 0;
              g.updateNetwork(0.02);
              const dwell = g.aiTrain.dwell, speed = g.aiTrain.speed, next = g.aiTrain.nextStopIndex;
              g.updateNetwork(14.1);
              return {dwell, speed, next, afterSpeed:g.aiTrain.speed, afterS:g.aiTrain.s};
            }""")
            check("P4: AI train stops at stations", ai_stop["dwell"] > 0 and ai_stop["speed"] == 0 and ai_stop["next"] == 2 and ai_stop["afterSpeed"] == 12, str(ai_stop))
            signal_red = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game;
              g.selectScenario('loop'); g.startGame();
              const sig = d.route.signals.find((s) => s.type === 'block');
              g.train.state.s = d.route.wrapS(sig.s - 100);
              g.aiTrain = {s:d.route.wrapS(sig.s + 100), speed:0, baseSpeed:0, dwell:0, active:true};
              return {aspect:g.signalStates().get(sig.id), id:sig.id};
            }""")
            check("P2: occupied block shows red", signal_red["aspect"] == "red", str(signal_red))
            red_light = page.evaluate("""() => {
              const d = window.__TRAIN_DEV__, g = d.game;
              g.selectScenario('loop'); g.startGame();
              const sig = d.route.signals.find((s) => s.type === 'block');
              const before = d.route.wrapS(sig.s - 10);
              const after = d.route.wrapS(sig.s + 10);
              g.train.state.s = before;
              g.aiTrain = {s:d.route.wrapS(sig.s + 100), speed:0, baseSpeed:0, dwell:0, active:true};
              const states = g.signalStates();
              g.train.state.s = after;
              g.train.state.v = 5;
              g.incidentPenalty = 0; g.redLightEvents = 0; g.redLightPassed = new Set();
              g.train.state.emergency = false; g.emergencyCount = 0;
              g.checkRedLight(before, states);
              return {events:g.redLightEvents, penalty:g.incidentPenalty, emergency:g.train.state.emergency, count:g.emergencyCount, passed:[...g.redLightPassed]};
            }""")
            check("P2: passing red signal trips protection", red_light["events"] == 1 and red_light["penalty"] >= 30 and red_light["emergency"] and red_light["count"] >= 1, str(red_light))
            page.evaluate("() => window.__TRAIN_DEV__.game.triggerNetworkDispatch(400)")
            page.wait_for_timeout(300)
            p4b = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, options:document.querySelectorAll('#incidentModal .incident-option').length})")
            check("P4: network conflict dispatch", p4b["mode"] == "incident" and p4b["options"] == 3, str(p4b))
            page.evaluate("() => document.querySelectorAll('#incidentModal .incident-option')[1].click()")
            page.wait_for_timeout(350)
            p4c = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {mode:g.mode, aiS:g.aiTrain?.s, trainS:g.train.state.s, modal:!document.getElementById('incidentModal').classList.contains('hidden')}; }""")
            check("P4: overtake/pass choice moves AI ahead", p4c["mode"] in ("running", "doors") and not p4c["modal"] and p4c["aiS"] != p4c["trainS"], str(p4c))

            # P5 custom run, daily challenge, local dispatch
            page.evaluate("() => window.__TRAIN_DEV__.game.toMenu()")
            page.wait_for_timeout(500)
            js_click(page, "#customRunBtn")
            page.wait_for_timeout(250)
            check("P5: custom run modal", page.is_visible("#customModal"))
            page.evaluate("() => localStorage.removeItem('akiyama-custom-presets')")
            page.fill("#customPresetName", "测试预设")
            page.select_option("#customBase", "loop")
            page.select_option("#customWeather", "fog")
            page.select_option("#customTime", "dusk")
            page.select_option("#customDifficulty", "standard")
            page.select_option("#customStart", "2")
            js_click(page, "#customPresetSave")
            page.wait_for_timeout(200)
            preset_saved = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {stored:g.customPresets(), options:[...document.querySelectorAll('#customPresetSelect option')].map((o) => o.value)}; }")
            page.select_option("#customBase", "express")
            page.select_option("#customWeather", "rain")
            page.select_option("#customTime", "night")
            page.select_option("#customDifficulty", "tight")
            page.select_option("#customStart", "5")
            js_click(page, "#customPresetLoad")
            page.wait_for_timeout(150)
            preset_loaded = page.evaluate("() => ({base:document.getElementById('customBase').value, weather:document.getElementById('customWeather').value, time:document.getElementById('customTime').value, difficulty:document.getElementById('customDifficulty').value, faults:document.getElementById('customFaults').value, stops:document.getElementById('customStops').value, start:document.getElementById('customStart').value})")
            js_click(page, "#customPresetDelete")
            page.wait_for_timeout(150)
            preset_after = page.evaluate("() => window.__TRAIN_DEV__.game.customPresets().length")
            check("P5: custom presets save/load/delete", len(preset_saved["stored"]) == 1 and preset_saved["options"] == ["测试预设"] and preset_loaded == {"base":"loop","weather":"fog","time":"dusk","difficulty":"standard","faults":"normal","stops":"6","start":"2"} and preset_after == 0, str({"saved":preset_saved,"loaded":preset_loaded,"after":preset_after}))
            page.select_option("#customBase", "express")
            page.select_option("#customWeather", "fog")
            page.select_option("#customTime", "night")
            page.select_option("#customDifficulty", "tight")
            page.select_option("#customStart", "0")
            js_click(page, "#customShareBtn")
            page.wait_for_timeout(150)
            share_code = page.input_value("#customShareCode")
            page.select_option("#customBase", "loop")
            page.select_option("#customWeather", "clear")
            page.select_option("#customTime", "dusk")
            page.select_option("#customDifficulty", "standard")
            page.select_option("#customStart", "0")
            js_click(page, "#customImportBtn")
            page.wait_for_timeout(150)
            share_restored = page.evaluate("() => ({base:document.getElementById('customBase').value, weather:document.getElementById('customWeather').value, time:document.getElementById('customTime').value, difficulty:document.getElementById('customDifficulty').value, faults:document.getElementById('customFaults').value, stops:document.getElementById('customStops').value, start:document.getElementById('customStart').value})")
            check("P5: custom share code round-trips", len(share_code) > 20 and share_restored == {"base":"express","weather":"fog","time":"night","difficulty":"tight","faults":"normal","stops":"6","start":"0"}, str({"code":share_code[:24],"restored":share_restored}))
            page.select_option("#customBase", "express")
            page.select_option("#customWeather", "rain")
            page.select_option("#customTime", "night")
            page.select_option("#customDifficulty", "tight")
            js_click(page, "#customStartBtn")
            page.wait_for_timeout(700)
            custom = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {scenario:g.scenarioId, rain:g.rainMode, target:g.targetStation.name, clock:document.getElementById('hudClock').textContent}; }""")
            check("P5: custom run starts", custom["scenario"] == "custom" and custom["rain"] and custom["target"] == "松谷" and custom["clock"].startswith("21:40"), str(custom))
            faults = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game;
              g.selectCustom({base:'loop',weather:'clear',time:'dusk',difficulty:'standard',faults:'off'});
              const off = g.nextIncidentAt === Infinity;
              g.toMenu();
              g.selectCustom({base:'loop',weather:'clear',time:'dusk',difficulty:'standard',faults:'high'});
              const high = g.nextIncidentAt < 35;
              return {off, high};
            }""")
            check("P5: custom fault frequency", faults["off"] and faults["high"], str(faults))
            stops = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game;
              g.selectCustom({base:'loop',weather:'clear',time:'dusk',difficulty:'standard',faults:'normal',stops:'2'});
              const two = g.stopSequence.length;
              g.toMenu();
              g.selectCustom({base:'loop',weather:'clear',time:'dusk',difficulty:'standard',faults:'normal',stops:'4'});
              const four = g.stopSequence.length;
              return {two, four};
            }""")
            check("P5: custom stop count", stops["two"] == 2 and stops["four"] == 4, str(stops))
            page.evaluate("() => { const g=window.__TRAIN_DEV__.game; g.toMenu(); g.selectCustom({base:'loop',weather:'fog',time:'dusk',difficulty:'standard'}); }")
            page.wait_for_timeout(700)
            fog = page.evaluate("""() => { const d=window.__TRAIN_DEV__, g=d.game; return {fog:g.fogMode, worldFog:d.world.fogMode, near:d.world.scene.fog.near, label:document.getElementById('pauseWeatherBtn').textContent, music:g.audio.desiredMusicTrack}; }""")
            check("Environmental: dense fog scenario", fog["fog"] and fog["worldFog"] and fog["near"] < 200 and "雾" in fog["label"] and fog["music"] == "fog", str(fog))
            page.evaluate("() => window.__TRAIN_DEV__.game.toMenu()")
            page.wait_for_timeout(500)
            js_click(page, "#dailyBtn")
            page.wait_for_timeout(600)
            daily = page.evaluate("() => ({scenario:window.__TRAIN_DEV__.game.scenarioId, mode:window.__TRAIN_DEV__.game.mode, ai:!!window.__TRAIN_DEV__.game.aiTrain})")
            check("P5: daily challenge starts", daily["scenario"] == "daily" and daily["mode"] == "running" and daily["ai"], str(daily))
            page.evaluate("() => window.__TRAIN_DEV__.game.toMenu()")
            page.wait_for_timeout(300)
            js_click(page, "#weeklyBtn")
            page.wait_for_timeout(600)
            weekly = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {scenario:g.scenarioId, mode:g.mode, ai:!!g.aiTrain, name:g.scenario.name}; }")
            check("P5: weekly challenge starts", weekly["scenario"] == "weekly" and weekly["mode"] == "running" and weekly["ai"] and "每周" in weekly["name"], str(weekly))
            page.evaluate("() => window.__TRAIN_DEV__.game.openDispatchConsole()")
            page.wait_for_timeout(250)
            dispatch = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, modal:!document.getElementById('dispatchModal').classList.contains('hidden')})")
            check("P5: local dispatch console", dispatch["mode"] == "dispatch" and dispatch["modal"], str(dispatch))
            dispatch_info = page.evaluate("() => document.getElementById('dispatchInfo')?.textContent ?? ''")
            check("P4: dispatch console shows AI next stop", "下一站" in dispatch_info or "停靠" in dispatch_info, dispatch_info)
            js_click(page, '[data-platform="2"]')
            page.wait_for_timeout(150)
            platform2 = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {platform:g.platformAssignment, active:document.querySelector('[data-platform="2"]').classList.contains('active'), label:document.getElementById('nextStationLabel').textContent, info:document.getElementById('dispatchInfo').textContent}; }""")
            check("P4: platform assignment can be changed", platform2["platform"] == "2" and platform2["active"] and "2站台" in platform2["label"] and "2 站台" in platform2["info"], str(platform2))
            js_click(page, '[data-dispatch="hold"]')
            page.wait_for_timeout(300)
            dispatch2 = page.evaluate("() => ({mode:window.__TRAIN_DEV__.game.mode, modal:!document.getElementById('dispatchModal').classList.contains('hidden')})")
            check("P5: dispatch order applies", dispatch2["mode"] in ("running", "doors") and not dispatch2["modal"], str(dispatch2))

            # P0 career shift and payout
            page.evaluate("() => window.__TRAIN_DEV__.game.toMenu()")
            page.wait_for_timeout(500)
            js_click(page, "#careerBtn")
            page.wait_for_timeout(250)
            check("P0: career briefing opens", page.is_visible("#careerModal"))
            js_click(page, "#careerStartBtn")
            page.wait_for_timeout(700)
            career0 = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {scenario:g.scenarioId, mode:g.mode, index:g.career.shift?.index, total:g.career.shift?.total, plan:g.career.shift?.scenarios, label:document.getElementById('careerBtnLabel').textContent, strip:!document.getElementById('careerShiftStrip').classList.contains('hidden'), progress:document.getElementById('careerShiftProgress').textContent}; }")
            check("P0: career shift starts", career0["mode"] == "running" and career0["index"] == 0 and career0["total"] == 3 and "1/3" in career0["label"] and career0["strip"] and "1 / 3" in career0["progress"], str(career0))
            contract0 = page.evaluate("() => ({label: window.__TRAIN_DEV__.game.serviceContract?.label ?? null})")
            check("P0: career service contract assigned", bool(contract0["label"]), str(contract0))
            title0 = page.evaluate("() => window.__TRAIN_DEV__.game.careerTitle?.() ?? null")
            check("P0: career service title available", bool(title0), str(title0))
            for idx in [1, 2, 3, 4, 5, 0]:
                page.evaluate(
                    f"""() => {{ const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
                    const st=d.route.stations[{idx}];
                    tr.reset({{s:st.stopS, doorsOpen:false, speed:0}}); tr.state.s=st.stopS;
                    g.arriveAtTarget(); g.dwellTime=99; }}"""
                )
                page.wait_for_timeout(90)
                page.evaluate("() => window.__TRAIN_DEV__.game.closeDoorsAndDepart()")
                page.wait_for_timeout(120)
            page.wait_for_timeout(1500)
            career1 = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {mode:g.mode, credits:g.career.credits, xp:g.career.xp, shiftIndex:g.career.shift?.index, summary:document.getElementById('resultCareer').textContent, nextVisible:!document.getElementById('resultNextBtn').classList.contains('hidden'), nextLabel:document.getElementById('resultNextBtn').textContent}; }")
            check("P0: career payout and next service", career1["mode"] == "results" and career1["credits"] > 0 and career1["xp"] > 0 and career1["shiftIndex"] == 1 and career1["nextVisible"] and "下一班" in career1["nextLabel"], str(career1))
            js_click(page, "#resultNextBtn")
            page.wait_for_timeout(700)
            career2 = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {scenario:g.scenarioId, mode:g.mode, index:g.career.shift?.index, cab:document.getElementById('hud').classList.contains('cab-view')}; }")
            check("P0: next career service starts", career2["mode"] == "running" and career2["scenario"] == "rain" and career2["index"] == 1 and career2["cab"], str(career2))

            # Complete the 3-service shift: rain loop then express
            for idx in [1, 2, 3, 4, 5, 0]:
                page.evaluate(
                    f"""() => {{ const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
                    const st=d.route.stations[{idx}];
                    tr.reset({{s:st.stopS, doorsOpen:false, speed:0}}); tr.state.s=st.stopS;
                    g.arriveAtTarget(); g.dwellTime=99; }}"""
                )
                page.wait_for_timeout(80)
                page.evaluate("() => window.__TRAIN_DEV__.game.closeDoorsAndDepart()")
                page.wait_for_timeout(110)
            page.wait_for_timeout(1450)
            career3 = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {mode:g.mode, shiftIndex:g.career.shift?.index, nextVisible:!document.getElementById('resultNextBtn').classList.contains('hidden'), nextLabel:document.getElementById('resultNextBtn').textContent}; }")
            check("P0: second shift service reaches result", career3["mode"] == "results" and career3["shiftIndex"] == 2 and career3["nextVisible"] and "急行" in career3["nextLabel"], str(career3))
            js_click(page, "#resultNextBtn")
            page.wait_for_timeout(650)
            expressCareer = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {scenario:g.scenarioId, mode:g.mode, index:g.career.shift?.index}; }")
            check("P0: third shift service starts express", expressCareer["scenario"] == "express" and expressCareer["index"] == 2, str(expressCareer))
            for idx in [5, 0]:
                page.evaluate(
                    f"""() => {{ const d=window.__TRAIN_DEV__, g=d.game, tr=d.train;
                    const st=d.route.stations[{idx}];
                    tr.reset({{s:st.stopS, doorsOpen:false, speed:0}}); tr.state.s=st.stopS;
                    g.arriveAtTarget(); g.dwellTime=99; }}"""
                )
                page.wait_for_timeout(90)
                page.evaluate("() => window.__TRAIN_DEV__.game.closeDoorsAndDepart()")
                page.wait_for_timeout(130)
            page.wait_for_timeout(1500)
            career4 = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {mode:g.mode, shift:g.career.shift, summary:document.getElementById('resultCareer').textContent, nextHidden:document.getElementById('resultNextBtn').classList.contains('hidden'), restartHidden:document.getElementById('resultRestartBtn').classList.contains('hidden'), credits:g.career.credits}; }""")
            check("P0: three-service shift completes", career4["mode"] == "results" and career4["shift"] is None and "班次完成" in career4["summary"] and career4["nextHidden"] and not career4["restartHidden"], str(career4))
            shift_log = page.evaluate("() => ({rows:document.getElementById('resultShiftLog').children.length, text:document.getElementById('resultShiftLog').textContent})")
            check("P0: shift summary lists all services", shift_log["rows"] == 3 and "环线" in shift_log["text"] and "秋雨" in shift_log["text"] and "急行" in shift_log["text"], str(shift_log))

            # Garage economy sink
            js_click(page, "#resultMenuBtn")
            page.wait_for_timeout(500)
            js_click(page, "#garageBtn")
            page.wait_for_timeout(250)
            garage0 = page.evaluate("() => ({visible:!document.getElementById('garageModal').classList.contains('hidden'), wallet:window.__TRAIN_DEV__.game.career.credits, ecoCost:document.querySelector('[data-buy=\"eco\"]')?.textContent})")
            check("P0: garage opens with funds", garage0["visible"] and garage0["wallet"] >= 600, str(garage0))
            js_click(page, '[data-buy="eco"]')
            page.wait_for_timeout(300)
            garage1 = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {wallet:g.career.credits, owned:g.career.upgrades.includes('eco'), applied:g.train.upgradeSet.has('eco'), modal:!document.getElementById('garageModal').classList.contains('hidden')}; }")
            check("P0: upgrade purchase deducts funds and applies", garage1["wallet"] < garage0["wallet"] and garage1["owned"] and garage1["applied"] and garage1["modal"], str(garage1))
            repair = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.career.credits = 1000;
              g.career.wear = 40;
              g.saveCareer();
              g.openGarage();
              const before = g.career.credits;
              const button = document.querySelector('[data-repair]');
              const has = !!button;
              button?.click();
              return {has, wear:g.career.wear, spent:before - g.career.credits, badge:g.achievements.has('master_mechanic'), modal:!document.getElementById('garageModal').classList.contains('hidden')};
            }""")
            check("P0: garage repair resets vehicle wear", repair["has"] and repair["wear"] == 0 and repair["spent"] > 0 and repair["badge"] and repair["modal"], str(repair))

            # Failed service must abort career shift without payout
            js_click(page, '[data-close="garageModal"]')
            page.wait_for_timeout(250)
            page.evaluate("() => window.__TRAIN_DEV__.game.startCareerShift()")
            page.wait_for_timeout(500)
            beforeFail = page.evaluate("() => ({credits:window.__TRAIN_DEV__.game.career.credits, shift:!!window.__TRAIN_DEV__.game.career.shift})")
            page.evaluate("() => window.__TRAIN_DEV__.game.finishLap()")
            page.wait_for_timeout(1400)
            fail = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; return {mode:g.mode, shift:g.career.shift, credits:g.career.credits, summary:document.getElementById('resultCareer').textContent, nextHidden:document.getElementById('resultNextBtn').classList.contains('hidden'), restartHidden:document.getElementById('resultRestartBtn').classList.contains('hidden'), cue:g.audio.lastCue}; }""")
            check("P0: missed service aborts shift without income", fail["mode"] == "results" and fail["shift"] is None and fail["credits"] == beforeFail["credits"] and "服务未完成" in fail["summary"] and fail["nextHidden"] and not fail["restartHidden"] and "fail" in (fail["cue"] or ""), str(fail))

            # P4 proximity consequence
            proximity = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('loop'); g.startGame(); g.aiTrain.s=g.route.wrapS(g.train.state.s+10); g.train.state.v=5; g.train.state.emergency=false; g.emergencyCount=0; g.incidentPenalty=0; g.networkWarningShown=false; g.networkCollision=false; g.updateNetwork(1/60); return {emergency:g.train.state.emergency, count:g.emergencyCount, penalty:g.incidentPenalty, collision:g.networkCollision}; }""")
            check("P4: AI proximity triggers emergency", proximity["emergency"] and proximity["count"] > 0 and proximity["penalty"] >= 25 and proximity["collision"], str(proximity))

            # Rank bonus is a real payout multiplier
            rank_bonus = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.career.shift=null; g.career.xp=400; const r=g.awardCareer({total:600,scoreMax:600,grade:'S',passengerAvg:100,overspeedEvents:0,emergencies:0,energy:0,failed:false}); return {level:g.rankInfo().level, bonus:r.rankBonus, payout:r.payout}; }""")
            check("P0: rank bonus applies to payout", rank_bonus["level"] == 2 and rank_bonus["bonus"] > 1 and rank_bonus["payout"] > 0, str(rank_bonus))
            maint = page.evaluate("""() => {
              const g = window.__TRAIN_DEV__.game;
              g.career.shift = null;
              const a = g.awardCareer({total:600,scoreMax:600,grade:'S',passengerAvg:100,overspeedEvents:0,emergencies:0,energy:0,failed:false});
              const b = g.awardCareer({total:600,scoreMax:600,grade:'S',passengerAvg:100,overspeedEvents:0,emergencies:3,energy:0,failed:false});
              return {clean:a.maintenance, hard:b.maintenance, cleanPay:a.payout, hardPay:b.payout};
            }""")
            check("P0: maintenance cost reduces payout", maint["hard"] > maint["clean"] and maint["hardPay"] < maint["cleanPay"], str(maint))

            # Starting a single service while a career shift is active asks first
            page.evaluate("() => window.__TRAIN_DEV__.game.toMenu()")
            page.wait_for_timeout(400)
            js_click(page, "#careerBtn")
            page.wait_for_timeout(200)
            js_click(page, "#careerStartBtn")
            page.wait_for_timeout(500)
            page.evaluate("() => window.__TRAIN_DEV__.game.toMenu()")
            page.wait_for_timeout(400)
            page.evaluate("document.getElementById('startBtn').click()")
            page.wait_for_timeout(300)
            abandon_modal = page.evaluate("() => !document.getElementById('abandonShiftModal').classList.contains('hidden')")
            check("P0: active shift warns before single service", abandon_modal)
            js_click(page, "#abandonShiftBtn")
            page.wait_for_timeout(500)
            abandon_state = page.evaluate("() => { const g=window.__TRAIN_DEV__.game; return {mode:g.mode, shift:g.career.shift}; }")
            check("P0: abandoning shift starts single service", abandon_state["mode"] == "running" and abandon_state["shift"] is None, str(abandon_state))

            coach = page.evaluate("""() => { const ui=window.__TRAIN_DEV__.game.ui; ui.showCoach({onStart:()=>{}, onSkip:()=>{}}); const result={visible:!document.getElementById('coachModal').classList.contains('hidden'), steps:document.querySelectorAll('.coach-steps > div').length, text:document.getElementById('coachModal').textContent}; ui.hideCoach(); return result; }""")
            check("onboarding: coach explains starting, stopping and doors", coach["visible"] and coach["steps"] == 4 and "起步" in coach["text"] and "信号" in coach["text"] and "停车" in coach["text"] and "开门" in coach["text"], str(coach))

            select = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const data=g.campaignUiData(); g.ui.showCampaign(data); return {count:data.levels.length, unlocked:data.unlocked, first:data.levels[0].title, secondLocked:!data.levels[1].unlocked, modal:!document.getElementById('campaignModal').classList.contains('hidden')}; }""")
            check("campaign: ten ordered levels with locks", select["count"] == 10 and select["unlocked"] == 1 and select["first"] == "初次发车" and select["secondLocked"] and select["modal"], str(select))
            detail = page.evaluate("""() => { const d=document.getElementById('campaignDetail'), b=document.getElementById('campaignStartBtn'); return {text:d.textContent, start:b.textContent, disabled:b.disabled}; }""")
            check("campaign: level detail explains goals", "过关条件" in detail["text"] and "完成两次停靠" in detail["text"] and not detail["disabled"], str(detail))
            locked_preview = page.evaluate("""() => { const row=document.querySelector('.campaign-level[data-level="1"]'); row.click(); const d=document.getElementById('campaignDetail'), b=document.getElementById('campaignStartBtn'); return {selected:row.classList.contains('selected'), text:d.textContent, disabled:b.disabled, label:b.textContent}; }""")
            check("campaign: locked levels can be previewed but not started", locked_preview["selected"] and "精准停车" in locked_preview["text"] and locked_preview["disabled"], str(locked_preview))
            arc = page.evaluate("""() => { const data=window.__TRAIN_DEV__.game.campaignUiData(); return {stars:data.stars, max:data.maxStars, last:data.levels[9].title, stops:data.levels[9].settings.stops, nightRain:data.levels[8].settings.weather}; }""")
            check("campaign: ten-level arc tracks stars and the final master level", arc["stars"] == 0 and arc["max"] == 30 and arc["last"] == "环线大师" and arc["stops"] == 6 and arc["nightRain"] == "rain", str(arc))
            started = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const ok=g.selectCampaignLevel(0); return {ok, mode:g.mode, scenario:g.scenarioId, index:g.campaignIndex, stops:g.stopSequence.length, tag:document.getElementById('missionTag').textContent}; }""")
            check("campaign: starting level one loads its two-stop goal", started["ok"] and started["mode"] == "running" and started["scenario"] == "campaign" and started["index"] == 0 and started["stops"] == 2 and "关卡 1" in started["tag"], str(started))
            evaluated = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const r=g.evaluateCampaign({total:150, scoreMax:200, results:[{stopError:2},{stopError:3}], failed:false, puncAvg:80, passengerAvg:85, overspeedEvents:0, emergencies:0}); return {passed:r.passed, stars:r.stars, next:r.nextIndex, goals:r.goals.map(g=>g.met)}; }""")
            check("campaign: goals award stars and unlock the next level", evaluated["passed"] and evaluated["stars"] == 3 and evaluated["next"] == 1 and all(evaluated["goals"]), str(evaluated))
            failed_campaign = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const r=g.evaluateCampaign({total:80, scoreMax:200, results:[{stopError:12},{stopError:9}], failed:true, puncAvg:40, passengerAvg:50, overspeedEvents:1, emergencies:1}); return {passed:r.passed, tips:r.tips}; }""")
            check("campaign: failure feedback names a fixable cause", not failed_campaign["passed"] and len(failed_campaign["tips"]) > 0 and any("停车" in tip or "准点" in tip for tip in failed_campaign["tips"]), str(failed_campaign))
            celebration = page.evaluate("""() => { const ui=window.__TRAIN_DEV__.game.ui; ui.celebrate({title:'测试关卡', stars:2}); const root=document.getElementById('celebration'); const result={pieces:root.querySelectorAll('.confetti').length, text:root.textContent, visible:!root.classList.contains('hidden')}; root.classList.add('hidden'); return result; }""")
            check("campaign: clear celebration shows stars and confetti", celebration["visible"] and celebration["pieces"] >= 20 and "★★" in celebration["text"], str(celebration))
            page.set_viewport_size({"width": 844, "height": 390})
            page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.ui.hideCampaign(); g.ui.hideCoach(); g.ui.showMenu(); }""")
            page.wait_for_timeout(250)
            menu_layout = page.evaluate("""() => { const r=s=>document.querySelector(s).getBoundingClientRect(); const a=r('#startBtn'), b=r('#campaignBtn'), m=r('.menu-mode'); return {startBottom:Math.round(a.bottom), campaignTop:Math.round(b.top), campaignRight:Math.round(b.right), modeTop:Math.round(m.top), overlap:a.bottom > b.top + 1 || b.bottom > m.top + 1}; }""")
            check("mobile: landscape primary actions stack without overlap", not menu_layout["overlap"] and menu_layout["startBottom"] <= menu_layout["campaignTop"] + 1 and menu_layout["campaignRight"] > 0, str(menu_layout))
            mobile_footer = page.evaluate("""() => { const m=document.getElementById('menu'); m.scrollTop=m.scrollHeight; const r=document.getElementById('codexBtn').getBoundingClientRect(); return {scrollable:m.scrollHeight > innerHeight, codexBottom:Math.round(r.bottom), vh:innerHeight, width:Math.round(r.width)}; }""")
            check("mobile: short landscape scrolls to codex and utilities", mobile_footer["scrollable"] and mobile_footer["codexBottom"] <= mobile_footer["vh"] + 1 and mobile_footer["width"] > 0, str(mobile_footer))
            mobile_campaign = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.ui.showCampaign(g.campaignUiData()); const p=document.querySelector('.campaign-panel').getBoundingClientRect(), b=document.getElementById('campaignStartBtn').getBoundingClientRect(), l=document.getElementById('campaignList').getBoundingClientRect(); const result={startBottom:Math.round(b.bottom), panelBottom:Math.round(p.bottom), listH:Math.round(l.height)}; g.ui.hideCampaign(); return result; }""")
            check("mobile: campaign start stays visible in short landscape", mobile_campaign["listH"] > 0 and mobile_campaign["startBottom"] <= mobile_campaign["panelBottom"] + 1, str(mobile_campaign))

            brake_start = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.selectScenario('loop'); g.startGame(); return {brake:g.train.state.brakeNotch, emergency:g.train.state.emergency}; }""")
            check("brake: a new service starts released", brake_start["brake"] == 0 and not brake_start["emergency"], str(brake_start))
            direction = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; const read=()=>document.querySelector('#directionOptions i.active')?.dataset.direction; g.train.state.reverser=1; g.updateHud(g.signalStates()); const forward=read(); g.train.state.reverser=-1; g.updateHud(g.signalStates()); const reverse=read(); g.train.state.reverser=1; g.updateHud(g.signalStates()); return {forward, reverse}; }""")
            check("HUD: direction handle marks forward and reverse", direction["forward"] == "1" and direction["reverse"] == "-1", str(direction))
            combo = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.combo=3; g.updateHud(g.signalStates()); const el=document.getElementById('comboBadge'); return {text:el.textContent, visible:!el.classList.contains('hidden'), hot:el.classList.contains('hot')}; }""")
            check("HUD: combo badge rewards consecutive clean stops", combo["visible"] and "×3" in combo["text"] and combo["hot"], str(combo))
            medal = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.stationMedals={}; g.recordStationMedal('qingchuan', 0.3); const dot=document.querySelector('.line-station[data-station="0"]'); return {saved:g.stationMedals?.qingchuan ?? null, gold:dot?.classList.contains('medal-gold') ?? false}; }""")
            check("station: best stop records a gold medal on the map", medal["saved"] == 0.3 and medal["gold"], str(medal))
            medal_ach = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.stationMedals={qingchuan:0.2,chaba:0.2,yunling:0.2,hupan:0.2,xiqiao:0.2,songgu:0.3}; g.recordStationMedal('songgu',0.3); return {collector:g.achievements.has('medal_collector'), gold:g.achievements.has('gold_line')}; }""")
            check("achievements: six station medals unlock the collection", medal_ach["collector"] and medal_ach["gold"], str(medal_ach))
            brake_release = page.evaluate("""() => { const g=window.__TRAIN_DEV__.game; g.train.state.emergency=true; g.train.state.brakeNotch=7; g.train.state.v=0; g.handleTouchAction('tractionUp'); return {brake:g.train.state.brakeNotch, emergency:g.train.state.emergency, traction:g.train.state.tractionNotch}; }""")
            check("brake: EB release and traction clear the brake", brake_release["brake"] == 0 and not brake_release["emergency"] and brake_release["traction"] > 0, str(brake_release))
            check("console: no runtime errors", not errors, "; ".join(errors[-3:]))
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=3)
        except subprocess.TimeoutExpired:
            server.kill()

    print("\nQA PLAYTEST")
    print("=" * 62)
    for name, ok, detail in results:
        print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  [{detail}]" if detail and not ok else ""))
    failed = [r for r in results if not r[1]]
    print("=" * 62)
    print(f"{len(results) - len(failed)}/{len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
