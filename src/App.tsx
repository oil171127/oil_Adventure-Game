import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from './audio/SoundEngine';
import { CharacterSelect } from './components/CharacterSelect';
import { GameHUD } from './components/GameHUD';
import {
  GameSummaryModal,
  GuideModal,
  InventoryModal,
  NpcDialogueModal,
  PauseModal,
  QuestsModal,
  SettingsModal,
} from './components/GameModals';
import { StartScreen } from './components/StartScreen';
import { ZoneSelect } from './components/ZoneSelect';
import { ACHIEVEMENTS, HERO_CLASSES, ITEM_CATALOG, QUESTS, ZONE_MAP } from './data/worldData';
import { ChestInstance, EnemyInstance, GameEngine } from './engine/GameEngine';
import {
  FloatingDamage,
  GameSettings,
  HeroClassId,
  InventoryItem,
  MiniMapEntity,
  PlayerRuntimeStats,
  QuestState,
  SaveGameData,
  ScreenState,
  ToastMessage,
  ZoneId,
} from './types/game';

const SAVE_KEY = 'lost_world_save_v1';

const DEFAULT_SETTINGS: GameSettings = {
  musicEnabled: true,
  sfxEnabled: true,
  masterVolume: 0.65,
  dayNightSpeed: 1,
  timeOfDay: 0.36, // pleasant morning sunlight
  showMobileControls: false,
  graphicsQuality: 'high',
};

function createInitialInventory(): InventoryItem[] {
  return [
    { ...ITEM_CATALOG.weapon_starter, quantity: 1, equipped: true },
    { ...ITEM_CATALOG.food, quantity: 2 },
    { ...ITEM_CATALOG.potion, quantity: 1 },
  ];
}

function createInitialQuests(): Record<string, QuestState> {
  const map: Record<string, QuestState> = {};
  QUESTS.forEach((q) => {
    map[q.id] = {
      id: q.id,
      status: q.id === 'q1_village' ? 'active' : 'available',
      progress: {},
    };
  });
  return map;
}

function loadSavedGame(): SaveGameData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveGameData;
    if (!parsed || typeof parsed.version !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('start');
  const [savedGame, setSavedGame] = useState<SaveGameData | null>(() => loadSavedGame());
  const [heroClass, setHeroClass] = useState<HeroClassId>('knight');
  const [selectedStartZone, setSelectedStartZone] = useState<ZoneId>('village');
  const [unlockedZones, setUnlockedZones] = useState<ZoneId[]>([
    'village',
    'forest',
    'lake',
    'mountain',
  ]);
  const [visitedZones, setVisitedZones] = useState<ZoneId[]>(['village']);
  const [loadingProgress, setLoadingProgress] = useState(0);

  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [inventory, setInventory] = useState<InventoryItem[]>(createInitialInventory);
  const [equippedWeaponId, setEquippedWeaponId] = useState<string>('weapon_starter');
  const [quests, setQuests] = useState<Record<string, QuestState>>(createInitialQuests);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [openedChests, setOpenedChests] = useState<string[]>([]);
  const [collectedWorldItems, setCollectedWorldItems] = useState<string[]>([]);

  const [hudStats, setHudStats] = useState<PlayerRuntimeStats>({
    hp: 140,
    maxHp: 140,
    stamina: 100,
    maxStamina: 100,
    level: 1,
    exp: 0,
    expToNext: 100,
    attack: 24,
    defense: 8,
    coins: 0,
    keys: 0,
    diamonds: 0,
    score: 0,
    enemiesDefeated: 0,
    chestsOpened: 0,
    x: 0,
    z: 6,
    yaw: 0,
    currentZone: 'village',
    timeOfDay: 0.36,
    nearbyPrompt: null,
  });
  const [miniMapEntities, setMiniMapEntities] = useState<MiniMapEntity[]>([]);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamage[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Modals
  const [activeModal, setActiveModal] = useState<
    'none' | 'inventory' | 'quests' | 'pause' | 'settings' | 'guide' | 'npc' | 'victory' | 'gameover'
  >('none');
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const toastIdRef = useRef(1);
  const dmgIdRef = useRef(1);

  // Refs for latest state inside engine callbacks
  const stateRef = useRef({
    heroClass,
    inventory,
    equippedWeaponId,
    quests,
    unlockedAchievements,
    unlockedZones,
    visitedZones,
    openedChests,
    collectedWorldItems,
    hudStats,
  });
  stateRef.current = {
    heroClass,
    inventory,
    equippedWeaponId,
    quests,
    unlockedAchievements,
    unlockedZones,
    visitedZones,
    openedChests,
    collectedWorldItems,
    hudStats,
  };

  const pushToast = useCallback(
    (title: string, subtitle?: string, variant: ToastMessage['variant'] = 'info') => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, title, subtitle, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const unlockAchievement = useCallback(
    (achId: string) => {
      if (stateRef.current.unlockedAchievements.includes(achId)) return;
      const def = ACHIEVEMENTS.find((a) => a.id === achId);
      if (!def) return;
      setUnlockedAchievements((prev) => (prev.includes(achId) ? prev : [...prev, achId]));
      engineRef.current?.grantRewards(def.rewardExp, 0);
      soundRef.current?.playLevelUp();
      pushToast(`ปลดล็อกความสำเร็จ: ${def.title}`, `+${def.rewardExp} EXP`, 'level');
    },
    [pushToast]
  );

  const advanceQuestObjectives = useCallback(
    (type: 'collect' | 'kill' | 'visit', targetId: string, delta = 1, absoluteCount?: number) => {
      setQuests((prev) => {
        let changed = false;
        const next: Record<string, QuestState> = { ...prev };

        for (const qDef of QUESTS) {
          const st = next[qDef.id];
          if (!st || st.status !== 'active') continue;

          const updatedProgress = { ...st.progress };
          let qChanged = false;

          for (const obj of qDef.objectives) {
            if (
              obj.type === type &&
              (obj.targetId === targetId || (type === 'kill' && obj.targetId === 'any'))
            ) {
              const cur = updatedProgress[obj.id] || 0;
              const newVal =
                typeof absoluteCount === 'number'
                  ? Math.min(obj.required, Math.max(cur, absoluteCount))
                  : Math.min(obj.required, cur + delta);
              if (newVal !== cur) {
                updatedProgress[obj.id] = newVal;
                qChanged = true;
              }
            }
          }

          if (qChanged) {
            changed = true;
            const allDone = qDef.objectives.every(
              (o) => (updatedProgress[o.id] || 0) >= o.required
            );
            next[qDef.id] = {
              ...st,
              progress: updatedProgress,
              status: allDone ? 'ready_to_turn_in' : 'active',
            };
            if (allDone) {
              pushToast(
                `ภารกิจพร้อมส่ง: ${qDef.title}`,
                `กลับไปพบ ${qDef.giverName} เพื่อรับรางวัล`,
                'quest'
              );
            }
          }
        }
        return changed ? next : prev;
      });
    },
    [pushToast]
  );

  const addItemToInventory = useCallback(
    (itemId: string, quantity: number) => {
      const catalogItem = ITEM_CATALOG[itemId];
      if (!catalogItem) return;

      setInventory((prev) => {
        const idx = prev.findIndex((i) => i.id === itemId);
        let next: InventoryItem[];
        if (idx >= 0) {
          next = prev.map((it, k) =>
            k === idx ? { ...it, quantity: it.quantity + quantity } : it
          );
        } else {
          next = [...prev, { ...catalogItem, quantity }];
        }

        // Sync currency shortcuts with engine
        const coins = next.find((i) => i.id === 'coin')?.quantity || 0;
        const keys = next.find((i) => i.id === 'key')?.quantity || 0;
        const diamonds = next.find((i) => i.id === 'diamond')?.quantity || 0;
        engineRef.current?.syncCurrencyCounts(coins, keys, diamonds);
        if (coins >= 50) unlockAchievement('ach_rich');
        return next;
      });

      advanceQuestObjectives('collect', itemId, quantity);
    },
    [advanceQuestObjectives, unlockAchievement]
  );

  const persistSave = useCallback(
    (silent = false) => {
      const s = stateRef.current;
      const data: SaveGameData = {
        version: 1,
        heroClass: s.heroClass,
        currentZone: s.hudStats.currentZone,
        playerPos: { x: s.hudStats.x, z: s.hudStats.z },
        level: s.hudStats.level,
        exp: s.hudStats.exp,
        hp: s.hudStats.hp,
        coins: s.hudStats.coins,
        keys: s.hudStats.keys,
        diamonds: s.hudStats.diamonds,
        score: s.hudStats.score,
        enemiesDefeated: s.hudStats.enemiesDefeated,
        chestsOpened: s.hudStats.chestsOpened,
        visitedZones: s.visitedZones,
        unlockedZones: s.unlockedZones,
        inventory: s.inventory,
        quests: s.quests,
        unlockedAchievements: s.unlockedAchievements,
        openedChests: s.openedChests,
        collectedWorldItems: s.collectedWorldItems,
        equippedWeaponId: s.equippedWeaponId,
        savedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        setSavedGame(data);
        if (!silent) {
          pushToast('บันทึกเกมสำเร็จ', 'ข้อมูลถูกจัดเก็บในเครื่องเรียบร้อยแล้ว', 'info');
        }
      } catch {
        if (!silent) {
          pushToast('ไม่สามารถบันทึกเกมได้', 'พื้นที่จัดเก็บ LocalStorage เต็มหรือถูกจำกัด', 'warning');
        }
      }
    },
    [pushToast]
  );

  // Start / Load session into 3D Engine
  const launchWorldSession = useCallback(
    (options: {
      hero: HeroClassId;
      zone: ZoneId;
      fromSave?: SaveGameData | null;
    }) => {
      setScreen('loading');
      setLoadingProgress(15);
      setActiveModal('none');

      if (!soundRef.current) {
        soundRef.current = new SoundEngine();
      }
      soundRef.current.unlock();
      soundRef.current.updateSettings(
        settings.musicEnabled,
        settings.sfxEnabled,
        settings.masterVolume
      );

      const save = options.fromSave;
      const initHero = save ? save.heroClass : options.hero;
      const initZone = save ? save.currentZone : options.zone;
      const initInv = save ? save.inventory : createInitialInventory();
      const initWeaponId = save ? save.equippedWeaponId : 'weapon_starter';
      const initQuests = save ? save.quests : createInitialQuests();
      const initAch = save ? save.unlockedAchievements : [];
      const initUnlocked = save
        ? save.unlockedZones
        : (['village', 'forest', 'lake', 'mountain'] as ZoneId[]);
      const initVisited = save ? save.visitedZones : [initZone];
      const initChests = save ? save.openedChests : [];
      const initWorldItems = save ? save.collectedWorldItems : [];

      setHeroClass(initHero);
      setInventory(initInv);
      setEquippedWeaponId(initWeaponId);
      setQuests(initQuests);
      setUnlockedAchievements(initAch);
      setUnlockedZones(initUnlocked);
      setVisitedZones(initVisited);
      setOpenedChests(initChests);
      setCollectedWorldItems(initWorldItems);

      window.setTimeout(() => setLoadingProgress(55), 180);
      window.setTimeout(() => {
        setLoadingProgress(90);
        setScreen('playing');

        requestAnimationFrame(() => {
          const mount = canvasMountRef.current;
          if (!mount) return;
          try {
            if (!engineRef.current) {
              engineRef.current = new GameEngine(mount, soundRef.current!, settings, {
                onHudUpdate: (stats, entities) => {
                  setHudStats(stats);
                  setMiniMapEntities(entities);
                },
                onZoneChanged: (zoneId) => {
                  const zDef = ZONE_MAP[zoneId];
                  pushToast(`เข้าสู่พื้นที่: ${zDef.name}`, zDef.englishName, 'info');
                  setUnlockedZones((prev) =>
                    prev.includes(zoneId) ? prev : [...prev, zoneId]
                  );
                  setVisitedZones((prev) => {
                    const next = prev.includes(zoneId) ? prev : [...prev, zoneId];
                    if (next.length >= 4) unlockAchievement('ach_explorer_4');
                    if (next.length >= 7) unlockAchievement('ach_explorer_all');
                    return next;
                  });
                  advanceQuestObjectives('visit', zoneId, 1, 1);
                },
                onInteractNpc: (npcId) => {
                  setActiveNpcId(npcId);
                  setActiveModal('npc');
                  engineRef.current?.setPaused(true);
                },
                onOpenChest: (chest: ChestInstance) => {
                  if (chest.requiresKey) {
                    const keyItem = stateRef.current.inventory.find((i) => i.id === 'key');
                    if (!keyItem || keyItem.quantity <= 0) {
                      pushToast(
                        'หีบสมบัติถูกล็อก!',
                        'ต้องใช้กุญแจปราสาทโบราณ (หาได้จากถ้ำสมบัติ)',
                        'warning'
                      );
                      return;
                    }
                    // Consume 1 key
                    setInventory((prev) =>
                      prev.map((i) =>
                        i.id === 'key' ? { ...i, quantity: Math.max(0, i.quantity - 1) } : i
                      )
                    );
                  }
                  engineRef.current?.markChestOpened(chest.id);
                  engineRef.current?.grantRewards(45, chest.rewardCoins);
                  addItemToInventory('coin', chest.rewardCoins);
                  chest.rewardItems.forEach((ri) => addItemToInventory(ri.id, ri.quantity));
                  setOpenedChests((prev) => {
                    const next = [...prev, chest.id];
                    if (next.length >= 2) unlockAchievement('ach_chest');
                    return next;
                  });
                  pushToast(
                    'เปิดหีบสมบัติสำเร็จ!',
                    `ได้รับ +${chest.rewardCoins} เหรียญทอง และไอเทมหายาก`,
                    'item'
                  );
                },
                onCollectItem: (worldItemId, itemId) => {
                  setCollectedWorldItems((prev) => [...prev, worldItemId]);
                  const cat = ITEM_CATALOG[itemId];
                  addItemToInventory(itemId, 1);
                  if (itemId === 'coin') {
                    engineRef.current?.grantRewards(10, 1);
                  } else if (itemId === 'diamond') {
                    engineRef.current?.grantRewards(35, 0);
                  } else {
                    engineRef.current?.grantRewards(15, 0);
                  }
                  pushToast(`เก็บไอเทม: ${cat?.name || itemId}`, undefined, 'item');
                },
                onEnemyKilled: (enemy: EnemyInstance) => {
                  addItemToInventory('coin', enemy.coinReward);
                  advanceQuestObjectives('kill', enemy.kind === 'boss' ? 'boss' : enemy.kind, 1);
                  if (stateRef.current.hudStats.enemiesDefeated + 1 >= 5) {
                    unlockAchievement('ach_slayer');
                  }
                  if (enemy.kind === 'boss') {
                    unlockAchievement('ach_boss');
                    // Mark boss quest ready/complete & show Victory!
                    setQuests((prev) => ({
                      ...prev,
                      q4_boss: {
                        id: 'q4_boss',
                        status: 'completed',
                        progress: { obj_visit_enemy: 1, obj_kill_boss: 1 },
                      },
                    }));
                    setActiveModal('victory');
                    engineRef.current?.setPaused(true);
                  }
                },
                onPlayerDamaged: () => {
                  // handled via floating damage & HUD
                },
                onPlayerDied: () => {
                  setActiveModal('gameover');
                  engineRef.current?.setPaused(true);
                },
                onFloatingDamage: (dmg) => {
                  const id = dmgIdRef.current++;
                  setFloatingDamages((prev) => [...prev.slice(-10), { ...dmg, id }]);
                  window.setTimeout(() => {
                    setFloatingDamages((prev) => prev.filter((f) => f.id !== id));
                  }, 850);
                },
                onContextLost: (lost) => setContextLost(lost),
              });
            }

            const heroDef = HERO_CLASSES.find((h) => h.id === initHero) || HERO_CLASSES[0];
            const weaponBonus = ITEM_CATALOG[initWeaponId]?.attackBonus || 0;
            engineRef.current.initSession({
              heroClass: initHero,
              startZone: initZone,
              playerPos: save ? save.playerPos : undefined,
              level: save ? save.level : 1,
              exp: save ? save.exp : 0,
              hp: save ? save.hp : heroDef.baseHp,
              coins: save ? save.coins : 0,
              keys: save ? save.keys : 0,
              diamonds: save ? save.diamonds : 0,
              score: save ? save.score : 0,
              enemiesDefeated: save ? save.enemiesDefeated : 0,
              chestsOpened: save ? save.chestsOpened : 0,
              weaponBonus,
              openedChests: initChests,
              collectedWorldItems: initWorldItems,
            });

            unlockAchievement('ach_first_step');
            setLoadingProgress(100);
          } catch (err) {
            setWebglError(
              err instanceof Error
                ? err.message
                : 'เบราว์เซอร์ไม่รองรับ WebGL หรือเกิดข้อผิดพลาดในการสร้างฉาก 3 มิติ'
            );
          }
        });
      }, 420);
    },
    [
      addItemToInventory,
      advanceQuestObjectives,
      pushToast,
      settings,
      unlockAchievement,
    ]
  );

  // Dispose WebGL engine on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts during play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      if (e.code === 'Escape') {
        if (activeModal !== 'none' && activeModal !== 'victory' && activeModal !== 'gameover') {
          setActiveModal('none');
          engineRef.current?.setPaused(false);
        } else if (activeModal === 'none') {
          setActiveModal('pause');
          engineRef.current?.setPaused(true);
        }
      } else if (e.code === 'KeyI' && (activeModal === 'none' || activeModal === 'inventory')) {
        const opening = activeModal !== 'inventory';
        setActiveModal(opening ? 'inventory' : 'none');
        engineRef.current?.setPaused(opening);
      } else if (e.code === 'KeyQ' && (activeModal === 'none' || activeModal === 'quests')) {
        const opening = activeModal !== 'quests';
        setActiveModal(opening ? 'quests' : 'none');
        engineRef.current?.setPaused(opening);
      } else if (e.code === 'Digit1' && activeModal === 'none') {
        handleUseItem('food');
      } else if (e.code === 'Digit2' && activeModal === 'none') {
        handleUseItem('potion');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleUseItem = (itemId: string) => {
    const item = inventory.find((i) => i.id === itemId && i.quantity > 0);
    if (!item || !item.usable) return;

    if (item.type === 'weapon') {
      setEquippedWeaponId(item.id);
      engineRef.current?.grantRewards(0, 0, item.attackBonus || 0);
      pushToast(`สวมใส่อาวุธ: ${item.name}`, `เพิ่มพลังโจมตี +${item.attackBonus || 0}`, 'item');
      return;
    }

    // Consume food or potion
    setInventory((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, quantity: Math.max(0, i.quantity - 1) } : i))
    );
    engineRef.current?.applyHealing(item.healHp || 0, item.restoreStamina || 0);
    pushToast(
      `ใช้ ${item.name}`,
      `ฟื้นฟู +${item.healHp || 0} HP · +${item.restoreStamina || 0} พลังงาน`,
      'info'
    );
  };

  const handleAcceptQuest = (questId: string) => {
    const qDef = QUESTS.find((q) => q.id === questId);
    if (!qDef) return;

    // Pre-populate already-visited zones or already-held keys/coins
    const initProg: Record<string, number> = {};
    for (const o of qDef.objectives) {
      if (o.type === 'visit' && visitedZones.includes(o.targetId as ZoneId)) {
        initProg[o.id] = 1;
      } else if (o.type === 'collect' && o.targetId === 'key') {
        initProg[o.id] = inventory.find((i) => i.id === 'key')?.quantity || 0;
      }
    }
    const allDone = qDef.objectives.every((o) => (initProg[o.id] || 0) >= o.required);

    setQuests((prev) => ({
      ...prev,
      [questId]: {
        id: questId,
        status: allDone ? 'ready_to_turn_in' : 'active',
        progress: initProg,
      },
    }));
    soundRef.current?.playHeal();
    pushToast(`รับภารกิจใหม่: ${qDef.title}`, qDef.description, 'quest');
  };

  const handleCompleteQuest = (questId: string) => {
    const qDef = QUESTS.find((q) => q.id === questId);
    if (!qDef) return;

    setQuests((prev) => ({
      ...prev,
      [questId]: { ...prev[questId], status: 'completed' },
    }));
    engineRef.current?.grantRewards(qDef.rewardExp, qDef.rewardCoins);
    addItemToInventory('coin', qDef.rewardCoins);
    qDef.rewardItems?.forEach((ri) => addItemToInventory(ri.id, ri.quantity));

    if (qDef.unlocksZone) {
      const uz = qDef.unlocksZone;
      setUnlockedZones((prev) => (prev.includes(uz) ? prev : [...prev, uz]));
    }

    soundRef.current?.playLevelUp();
    pushToast(
      `สำเร็จภารกิจ: ${qDef.title}`,
      `ได้รับ +${qDef.rewardExp} EXP และ +${qDef.rewardCoins} เหรียญทอง`,
      'level'
    );
    persistSave(true);
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleExitToTitle = () => {
    persistSave(true);
    engineRef.current?.dispose();
    engineRef.current = null;
    setActiveModal('none');
    setScreen('start');
  };

  const completedQuestsCount = Object.values(quests).filter(
    (q) => q.status === 'completed'
  ).length;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070b14]">
      {/* Dedicated Isolated WebGL Viewport Container */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 w-full h-full ${screen === 'playing' ? 'block' : 'hidden'}`}
      />

      {/* Start Screen */}
      {screen === 'start' && (
        <StartScreen
          savedGame={savedGame}
          onNewGame={() => setScreen('character_select')}
          onContinueGame={() =>
            launchWorldSession({
              hero: savedGame?.heroClass || 'knight',
              zone: savedGame?.currentZone || 'village',
              fromSave: savedGame,
            })
          }
          onOpenZoneSelect={() => setScreen('zone_select')}
          onOpenGuide={() => setActiveModal('guide')}
        />
      )}

      {/* Character Select */}
      {screen === 'character_select' && (
        <CharacterSelect
          selectedHero={heroClass}
          onSelectHero={setHeroClass}
          onConfirm={() => setScreen('zone_select')}
          onBack={() => setScreen('start')}
        />
      )}

      {/* Zone / Stage Select */}
      {screen === 'zone_select' && (
        <ZoneSelect
          selectedZone={selectedStartZone}
          unlockedZones={unlockedZones}
          onSelectZone={setSelectedStartZone}
          onLaunch={(zId) => launchWorldSession({ hero: heroClass, zone: zId })}
          onBack={() => setScreen('character_select')}
        />
      )}

      {/* Loading Screen */}
      {screen === 'loading' && (
        <div className="fixed inset-0 z-50 bg-[#070b14] flex flex-col items-center justify-center p-6 text-center space-y-5">
          <div className="font-display text-3xl md:text-4xl font-extrabold text-amber-400 tracking-wider">
            THE LOST WORLD
          </div>
          <p className="text-sm text-slate-300">
            กำลังสร้างภูมิประเทศ 3 มิติ ป่าไม้ ทะเลสาบ น้ำตก และปราสาทโบราณ...
          </p>
          <div className="w-72 md:w-96 h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
            <div
              className="h-full bg-gradient-to-r from-sky-500 via-emerald-400 to-amber-400 transition-all duration-300"
              style={{ width: `${loadingProgress}%` }}
            />
          </div>
          <span className="font-mono-num text-xs text-amber-300">{loadingProgress}%</span>
        </div>
      )}

      {/* WebGL Error / Context Lost Recovery */}
      {(webglError || contextLost) && (
        <div className="fixed inset-0 z-50 bg-[#070b14]/95 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-rose-400">
            เกิดข้อผิดพลาดในการแสดงผล 3 มิติ (WebGL)
          </h2>
          <p className="text-sm text-slate-300 max-w-md">
            {webglError || 'การเชื่อมต่อกราฟิก WebGL ถูกตัดชั่วคราว กรุณารีโหลดหรือกลับหน้าหลัก'}
          </p>
          <button
            onClick={handleExitToTitle}
            className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
          >
            กลับสู่หน้าหลัก
          </button>
        </div>
      )}

      {/* Live Game HUD */}
      {screen === 'playing' && (
        <GameHUD
          heroClass={heroClass}
          stats={hudStats}
          miniMapEntities={miniMapEntities}
          inventory={inventory}
          quests={quests}
          settings={settings}
          floatingDamages={floatingDamages}
          toasts={toasts}
          isTouchDevice={isTouchDevice}
          onOpenInventory={() => {
            setActiveModal('inventory');
            engineRef.current?.setPaused(true);
          }}
          onOpenQuests={() => {
            setActiveModal('quests');
            engineRef.current?.setPaused(true);
          }}
          onOpenSettings={() => {
            setActiveModal('settings');
            engineRef.current?.setPaused(true);
          }}
          onPause={() => {
            setActiveModal('pause');
            engineRef.current?.setPaused(true);
          }}
          onToggleAudio={() => {
            const anyOn = settings.musicEnabled || settings.sfxEnabled;
            handleUpdateSettings({
              ...settings,
              musicEnabled: !anyOn,
              sfxEnabled: !anyOn,
            });
          }}
          onUseItem={handleUseItem}
          onAttack={() => engineRef.current?.triggerAttack()}
          onJump={() => engineRef.current?.triggerJump()}
          onBlock={(active) => engineRef.current?.triggerBlock(active)}
          onInteract={() => engineRef.current?.triggerInteract()}
          onMobileMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
          onMobileSprint={(s) => engineRef.current?.setMobileSprint(s)}
        />
      )}

      {/* Active Modals */}
      {activeModal === 'inventory' && (
        <InventoryModal
          inventory={inventory}
          equippedWeaponId={equippedWeaponId}
          onUseItem={handleUseItem}
          onClose={() => {
            setActiveModal('none');
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {activeModal === 'quests' && (
        <QuestsModal
          quests={quests}
          unlockedAchievements={unlockedAchievements}
          onClose={() => {
            setActiveModal('none');
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {activeModal === 'npc' && activeNpcId && (
        <NpcDialogueModal
          npcId={activeNpcId}
          quests={quests}
          onAcceptQuest={handleAcceptQuest}
          onCompleteQuest={handleCompleteQuest}
          onClose={() => {
            setActiveModal('none');
            setActiveNpcId(null);
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {activeModal === 'pause' && (
        <PauseModal
          unlockedZones={unlockedZones}
          onResume={() => {
            setActiveModal('none');
            engineRef.current?.setPaused(false);
          }}
          onSave={() => persistSave(false)}
          onTeleportZone={(zoneId) => {
            const z = ZONE_MAP[zoneId];
            if (z) {
              engineRef.current?.teleportTo(z.center.x, z.center.z + 6);
              setActiveModal('none');
              engineRef.current?.setPaused(false);
              pushToast(`วาร์ปสู่: ${z.name}`, z.englishName, 'info');
            }
          }}
          onOpenSettings={() => setActiveModal('settings')}
          onOpenGuide={() => setActiveModal('guide')}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdate={handleUpdateSettings}
          onResetSave={() => {
            localStorage.removeItem(SAVE_KEY);
            setSavedGame(null);
            pushToast('ล้างข้อมูลเซฟแล้ว', 'สามารถเริ่มการผจญภัยใหม่ได้ทันที', 'warning');
          }}
          onClose={() => {
            setActiveModal('none');
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {activeModal === 'guide' && (
        <GuideModal
          onClose={() => {
            setActiveModal('none');
            if (screen === 'playing') engineRef.current?.setPaused(false);
          }}
        />
      )}

      {(activeModal === 'victory' || activeModal === 'gameover') && (
        <GameSummaryModal
          mode={activeModal}
          stats={hudStats}
          completedQuestsCount={completedQuestsCount}
          onRestart={() => {
            localStorage.removeItem(SAVE_KEY);
            setSavedGame(null);
            launchWorldSession({ hero: heroClass, zone: 'village' });
          }}
          onRespawnOrContinue={() => {
            if (activeModal === 'gameover') {
              engineRef.current?.teleportTo(0, 6);
              engineRef.current?.applyHealing(999, 999);
            }
            setActiveModal('none');
            engineRef.current?.setPaused(false);
          }}
          onExitToTitle={handleExitToTitle}
        />
      )}
    </div>
  );
}
