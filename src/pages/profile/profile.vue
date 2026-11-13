<template>
  <view class="profile" :class="themeSkinClass">
    <!-- 用户信息卡片 -->
    <view class="user-card">
      <view class="avatar-section">
        <view class="avatar-frame" :class="levelFrameClass">
          <view class="avatar">
            <view class="avatar-head"></view>
            <view class="avatar-body"></view>
          </view>
        </view>
      </view>
      <text class="user-name">{{ store.user.nickname }}</text>
      <text class="user-level">Lv.{{ store.user.level }}{{ levelMaxed ? ' · 满级' : '' }}</text>
      <text v-if="activeBadgeItem" class="user-badge">{{ activeBadgeItem.icon }} {{ activeBadgeItem.name }}</text>
      <view class="exp-section">
        <view class="exp-bar">
          <view class="exp-fill" :style="{ width: expPercent + '%' }"></view>
        </view>
        <text class="exp-text">{{ levelMaxed ? ('已满级 · 累计 ' + store.user.exp + ' EXP') : (store.user.exp - store.expAtCurrentLevel(store.user.level) + ' / ' + store.expNeededForNextLevel(store.user.level) + ' EXP') }}</text>
      </view>
    </view>

    <!-- 当前称号：等级称号 > 收藏称号 > 星数称号，同一时刻只展示一个 -->
    <view class="title-card" :class="{ gilded: userStore.hasShopItem('title-gild') }" @tap="openTitleSheet">
      <view class="title-head">
        <text class="card-title">🏅 当前称号</text>
        <text class="title-switch">切换 ›</text>
      </view>
      <view class="title-main">
        <view class="title-name-row">
          <text class="title-name">{{ displayTitleName }}</text>
          <text class="title-flag">{{ titleSource }}</text>
        </view>
        <view class="title-meta">
          <text class="title-book">{{ volumeTitleState.label }}</text>
          <text v-if="volumeTitleState.maxStars > 0" class="title-stars">{{ volumeTitleState.title }} · {{ volumeTitleState.stars }}/{{ volumeTitleState.maxStars }} 星</text>
          <text v-else class="title-stars">{{ volumeTitleState.title }}</text>
        </view>
      </view>
    </view>

    <!-- 图鉴展柜：买了展柜才出现，纯陈列，不加任何数值 -->
    <view v-if="displayCaseItems.length" class="display-case">
      <view class="title-head">
        <text class="card-title">🏛 我的展柜</text>
        <text class="title-switch">最近点亮</text>
      </view>
      <view class="case-grid">
        <view v-for="item in displayCaseItems" :key="item.key" class="case-slot">
          <text class="case-name">{{ item.label }}</text>
          <text class="case-stars">{{ '★'.repeat(item.stars) }}{{ '☆'.repeat(Math.max(0, 3 - item.stars)) }}</text>
        </view>
      </view>
    </view>

    <!-- 称号半屏：30 枚两列，已获得可佩戴，未获得只提示 -->
    <view v-if="titleSheetOpen" class="title-mask" @tap="closeTitleSheet">
      <view class="title-sheet" @tap.stop>
        <view class="title-sheet-head">
          <text class="title-sheet-title">🏅 称号</text>
          <text class="title-sheet-meta">收藏 {{ titleState.unlockedTitles }}/{{ titleState.totalTitles }}</text>
          <text class="title-sheet-close" @tap="closeTitleSheet">✕</text>
        </view>
        <text class="title-sheet-tip">等级称号随等级自动解锁，收藏称号靠集齐课卡；两者共用同一个展示位，选一个另一个自动让位。</text>
        <view class="title-sheet-scroll">
          <view class="ts-group">
            <text class="ts-group-title">🎖 等级称号</text>
            <view class="ts-grid">
              <view
                v-for="item in levelTitleState.list"
                :key="item.id"
                class="ts-item"
                :class="{ on: item.unlocked, equipped: item.equipped }"
                @tap="pickLevelTitle(item)"
              >
                <text class="ts-name">{{ item.name }}</text>
                <text class="ts-state">{{ item.unlocked ? (item.equipped ? '佩戴中' : '已获得') : ('Lv.' + item.level + ' 解锁') }}</text>
              </view>
            </view>
          </view>
          <view v-for="row in titleState.bySubject" :key="row.subject" class="ts-group">
            <text class="ts-group-title">{{ row.icon }} {{ row.subjectName }}</text>
            <view class="ts-grid">
              <view
                v-for="item in [row.title, ...row.volumes.map(v => titleState.titlesById[v.titleId]).filter(Boolean)]"
                :key="item.id"
                class="ts-item"
                :class="{ on: item.complete, equipped: userStore.activeLevelTitle === LEVEL_TITLE_OFF && userStore.activeCardTitle === item.id }"
                :style="item.complete ? { '--ts-accent': item.accent, '--ts-tint': item.tint } : null"
                @tap="pickTitle(item)"
              >
                <text class="ts-name">{{ item.short }}</text>
                <text class="ts-state">{{ item.complete ? (userStore.activeLevelTitle === LEVEL_TITLE_OFF && userStore.activeCardTitle === item.id ? '佩戴中' : '已获得') : '差 ' + item.remaining + ' 张' }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 资源统计：收敛成一行摘要（经验只在 hero 里出现一次） -->
    <view class="resources-card">
      <view class="resource-item">
        <view class="app-icon icon-coin resource-icon"></view>
        <text class="resource-value">{{ store.user.coins }}</text>
        <text class="resource-label">金币</text>
      </view>
      <view class="resource-divider"></view>
      <view class="resource-item">
        <text class="resource-icon">📚</text>
        <text class="resource-value">{{ userStore.studyDays }}</text>
        <text class="resource-label">学习天数</text>
      </view>
      <view class="resource-divider"></view>
      <view class="resource-item">
        <text class="resource-icon">📝</text>
        <text class="resource-value">{{ store.wrongQuestions.length }}</text>
        <text class="resource-label">错题</text>
      </view>
    </view>

    <!-- 学习功能：主列表层，和账号同步同级可见，不折叠 -->
    <view class="menu-section">
      <text class="section-title">📚 学习功能</text>
      <view class="menu-item" @tap="openWeeklyTasks">
        <text class="menu-icon-text">🎯</text>
        <text class="menu-text">周常任务</text>
        <text class="menu-badge atlas-badge">本周 {{ weeklyDone }}/{{ weeklyTotal }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="openParentReport">
        <text class="menu-icon-text">📊</text>
        <text class="menu-text">家长周报</text>
        <text v-if="reportDays > 0" class="menu-badge atlas-badge">本周 {{ reportDays }} 天</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="openOfflineBooks">
        <text class="menu-icon-text">📥</text>
        <text class="menu-text">离线题库</text>
        <text v-if="offlineBooks > 0" class="menu-badge atlas-badge">已可离线 {{ offlineBooks }} 册</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="openKnowledgeAtlas">
        <view class="app-icon icon-atlas menu-icon-text"></view>
        <text class="menu-text">知识图鉴</text>
        <text class="menu-badge atlas-badge">已收录 {{ atlasProgress.collected }}/{{ atlasProgress.total }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="showNotes = true">
        <text class="menu-icon-text">📝</text>
        <text class="menu-text">我的摘录</text>
        <text class="menu-badge">{{ noteTotal }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="showWrongQuestions">
        <text class="menu-icon-text">📇</text>
        <text class="menu-text">错题本</text>
        <text class="menu-badge" v-if="store.wrongQuestions.length > 0">{{ store.wrongQuestions.length }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" :class="{ disabled: store.wrongQuestions.length === 0 }" @tap="startWrongPractice">
        <text class="menu-icon-text">🔄</text>
        <text class="menu-text">错题重练</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" :class="{ disabled: store.wrongQuestions.length === 0 }" @tap="clearWrongQuestions">
        <text class="menu-icon-text">🗑️</text>
        <text class="menu-text">清除错题本</text>
        <text class="menu-arrow">›</text>
      </view>
    </view>

    <!-- 学习伙伴：入口卡片，点开弹层，不新增页面 -->
    <view class="companion-card" @tap="openCompanion">
      <view class="companion-entry-avatar">
        <PartnerAvatar :w="44" :h="64" view="head" :mood="userStore.companionMood.value" legacy-src="/static/companion/guide-avatar.webp" />
      </view>
      <view class="companion-entry-info">
        <text class="card-title companion-entry-title">🌱 学习伙伴</text>
        <text class="companion-entry-status">Lv.{{ userStore.companionLevel }} · {{ companionMoodText }}</text>
        <view class="companion-entry-bar">
          <view class="companion-entry-fill" :style="{ width: userStore.companionMood.value + '%' }"></view>
        </view>
      </view>
      <text class="companion-entry-arrow">查看 ›</text>
    </view>

    <!-- 金币商店入口：所有消费项收进独立展示层，个人页只留入口，避免长列表下拖 -->
    <view class="shop-entry" @tap="openShop">
      <text class="shop-entry-icon">🪙</text>
      <view class="shop-entry-info">
        <text class="card-title shop-entry-title">金币商店</text>
        <text class="shop-entry-sub">徽章 {{ ownedBadgeCount }}/{{ shopItems.length }} · 装扮 {{ ownedOutfitCount }}/{{ companionOutfits.length }} · 角色 {{ ownedCharacterCount }}/{{ companionCharacters.length }} · 知识卡 {{ companionOwnedCount }}/{{ companionCardTotal }}</text>
      </view>
      <text class="shop-entry-coins">{{ store.user.coins }} 金币</text>
      <text class="shop-entry-arrow">›</text>
    </view>


    <!-- 账号同步（登录后跨设备同步答题数据）：主列表层 -->
    <!-- #ifdef H5 || MP-WEIXIN -->
    <view class="settings-card">
      <text class="card-title">☁️ 账号同步</text>

      <!-- 本机学习日期晚于今天：给出可见提示与修正入口 -->
      <view v-if="futureStudyDate" class="date-warning">
        <text class="date-warning-text">本机学习日期 {{ userStore.lastStudyDate }} 晚于今天 {{ realTodayKey }}，可能是调试日期偏移遗留，会影响学习天数与出游判定。</text>
        <view class="date-warning-btn" :class="{ disabled: fixingDate }" @tap="onFixStudyDate">
          <text class="date-warning-btn-text">{{ fixingDate ? '修正中…' : '修正为今天' }}</text>
        </view>
      </view>

      <!-- 存档损坏：降级界面也要能从这里恢复 -->
      <view v-if="storageDamaged" class="date-warning">
        <text class="date-warning-text">本机存档存在无法解析的内容，原始内容已备份且本次不会覆盖。若有历史备份，建议用下方入口恢复。</text>
      </view>

      <!-- 本机备份：只读概况 + 恢复入口（仅在备份属于当前账号时给出） -->
      <view v-if="backupInfo.hasBackup" class="backup-panel">
        <text class="backup-line">最近备份 {{ backupTimeText }} · {{ backupInfo.layers }} 层 · {{ backupInfo.bytes }} 字节</text>
        <text class="backup-note">{{ backupNote }}</text>
        <view v-if="backupInfo.restorable" class="date-warning-btn" :class="{ disabled: restoring }" @tap="onRestoreBackup">
          <text class="date-warning-btn-text">{{ restoring ? '恢复中…' : '从备份恢复' }}</text>
        </view>
      </view>

      <!-- 未登录：账号密码登录（账号由管理员发放，无注册入口） -->
      <view v-if="!syncState.loggedIn" class="cloud-form">
        <text class="cloud-hint">登录后答题记录、闯关进度会加密同步到云端，换设备登录同一账号即可恢复。不登录也能正常单机使用。本机首次登录某账号时以云端数据为准，原有本机数据会保留一份备份。</text>

        <view class="field">
          <text class="field-label">账号</text>
          <input class="field-input" type="text" v-model="account" placeholder="向管理员领取账号" :disabled="submitting" />
        </view>

        <view class="field">
          <text class="field-label">密码</text>
          <input class="field-input" password v-model="password" placeholder="请输入密码" :disabled="submitting" />
        </view>

        <text v-if="formError" class="field-error">{{ formError }}</text>

        <view class="cloud-submit" :class="{ disabled: submitting }" @tap="onSubmit">
          <text class="cloud-submit-text">{{ submitting ? '登录中…' : '登录' }}</text>
        </view>

        <text class="cloud-footnote">账号由管理员统一发放，不支持自助注册。忘记密码请联系管理员重置。</text>
      </view>

      <!-- 已登录 -->
      <view v-else class="cloud-logged">
        <view class="cloud-status-row">
          <text class="cloud-status-label">账号</text>
          <text class="cloud-status-value">{{ syncState.user && syncState.user.account ? syncState.user.account : '已登录' }}</text>
        </view>
        <view class="cloud-status-row">
          <text class="cloud-status-label">上次同步</text>
          <text class="cloud-status-value">{{ lastSyncText }}</text>
        </view>
        <view class="cloud-status-row" v-if="syncState.pending.length > 0">
          <text class="cloud-status-label">待同步</text>
          <text class="cloud-status-value">{{ syncState.pending.length }} 项</text>
        </view>
        <view class="cloud-login-btns">
          <view class="cloud-btn sync" @tap="onSyncNow">
            <text class="cloud-btn-text">立即同步</text>
          </view>
          <view class="cloud-btn logout" @tap="onSignOut">
            <text class="cloud-btn-text">退出登录</text>
          </view>
        </view>
      </view>

      <text v-if="syncState.lastError" class="cloud-error">{{ syncState.lastError }}</text>
    </view>
    <!-- #endif -->

    <!-- 外观：三档，选完立即生效 -->
    <view class="settings-card theme-card">
      <text class="card-title">🎨 外观</text>
      <view class="theme-seg">
        <view
          v-for="opt in themeOptions"
          :key="opt.value"
          class="theme-seg-item"
          :class="{ on: userStore.themeMode === opt.value }"
          @tap="chooseTheme(opt.value)"
        >
          <text class="theme-seg-icon">{{ opt.icon }}</text>
          <text class="theme-seg-text">{{ opt.label }}</text>
        </view>
      </view>
    </view>

    <!-- 高级设置：只收真正低频的项（数据、关于），默认不展开 -->
    <view class="settings-card advanced-card">
      <view class="card-collapse-head" @tap="showAdvanced = !showAdvanced">
        <text class="card-title card-title-inline">🧩 高级设置</text>
        <text class="collapse-arrow" :class="{ open: showAdvanced }">›</text>
      </view>
      <view v-if="showAdvanced" class="advanced-body">
    <!-- 数据管理 -->
    <view class="menu-section">
      <text class="section-title">💾 数据管理</text>
      <view class="menu-item" @tap="exportData">
        <text class="menu-icon-text">📤</text>
        <text class="menu-text">导出备份</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="showImportDialog">
        <text class="menu-icon-text">📥</text>
        <text class="menu-text">导入备份</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="showDataStats">
        <text class="menu-icon-text">📊</text>
        <text class="menu-text">数据统计</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="toggleReportSwitch">
        <text class="menu-icon-text">📡</text>
        <text class="menu-text">学习数据上报 · {{ reportEnabled ? '已开启' : '已关闭' }}</text>
        <text class="menu-arrow">›</text>
      </view>
    </view>

    <!-- 关于：版本号构建期取自 package.json -->
    <view class="settings-card about-card">
      <text class="card-title">ℹ️ 关于</text>
      <view class="about-row">
        <text class="about-label">版本</text>
        <text class="about-value" @tap="handleVersionTap">v{{ appVersion }}</text>
      </view>
      <view class="about-row">
        <text class="about-label">题库</text>
        <text class="about-value">{{ quizVersion || '待同步' }}</text>
      </view>
      <view class="about-row">
        <text class="about-label">内容</text>
        <text class="about-value">知识卡 {{ ATLAS_TOTAL }} 张 · {{ getCardPackGroups().length }} 册</text>
      </view>
    </view>
      </view>
    </view>

    <!-- 调试日期：仅通过版本号连点 7 次开启，不进入普通用户路径 -->
    <view v-if="store.isDebugMode" class="settings-card debug-card">
      <text class="card-title">🧪 调试日期</text>
      <text class="debug-tip">当前生效日期 {{ debugToday }} · 偏移 {{ store.debugDateOffset }} 天</text>
      <view class="debug-actions">
        <view class="debug-btn" @tap="store.advanceDebugDays(-1)">-1 天</view>
        <view class="debug-btn" @tap="store.advanceDebugDays(1)">+1 天</view>
        <view class="debug-btn debug-btn-exit" @tap="store.exitDebugMode()">退出</view>
      </view>
    </view>

    <!-- 数据导入弹窗 -->
    <view v-if="showImportPanel" class="popup-mask" @tap="showImportPanel = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">导入备份数据</text>
          <text class="close-btn" @tap="showImportPanel = false">✕</text>
        </view>
        <view class="import-content">
          <textarea class="import-textarea" v-model="importText" placeholder="请粘贴备份JSON数据" />
          <view class="import-btns">
            <view class="import-btn merge" @tap="doImport(true)">
              <text>合并导入</text>
            </view>
            <view class="import-btn replace" @tap="doImport(false)">
              <text>覆盖导入</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 数据统计弹窗 -->
    <view v-if="showStatsPanel" class="popup-mask" @tap="showStatsPanel = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">数据统计</text>
          <text class="close-btn" @tap="showStatsPanel = false">✕</text>
        </view>
        <scroll-view scroll-y class="stats-scroll">
          <view class="stats-grid">
            <view class="stat-card">
              <text class="stat-num">{{ store.answerHistory.length }}</text>
              <text class="stat-label">总答题数</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.completedChapters.length }}</text>
              <text class="stat-label">已完成章节</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ Object.keys(store.levelProgress).length }}</text>
              <text class="stat-label">已闯关数</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.achievements.length }}</text>
              <text class="stat-label">获得成就</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.wrongQuestions.length }}</text>
              <text class="stat-label">待攻克错题</text>
            </view>
            <view class="stat-card">
              <text class="stat-num">{{ store.user.coins }}</text>
              <text class="stat-label">金币总数</text>
            </view>
          </view>
          <view v-if="store.isDebugMode" class="stats-detail">
            <text class="detail-title">🩺 验证指标</text>
            <view class="metrics-row">
              <view v-for="m in metricsCards" :key="m.label" class="metric-card">
                <text class="metric-value">{{ m.value }}</text>
                <text class="metric-label">{{ m.label }}</text>
                <text class="metric-hint">{{ m.hint }}</text>
              </view>
            </view>
            <text v-if="metricsSnapshot.derivedDays > 0" class="metrics-derived">
              含 {{ metricsSnapshot.derivedDays }} 天由旧存档回算（派生），导出时单独标注
            </text>
            <text class="metrics-copy" @tap="copyMetrics">复制指标 JSON</text>
            <text class="metrics-copy snapshot-btn" @tap="generateSnapshot">{{ snapshotBusy ? '生成中…' : '生成周报快照' }}</text>
            <text v-if="snapshotMeta" class="metrics-last">
              上次快照 {{ snapshotTimeText }} · gzip {{ snapshotSizeText }} · 用时 {{ snapshotMeta.tookMs }} ms
            </text>
          </view>
          <view class="stats-detail">
            <text class="detail-title">📈 答题趋势（最近7天）</text>
            <view class="trend-bars">
              <view v-for="(day, i) in last7Days" :key="i" class="trend-bar">
                <view class="trend-fill" :style="{ height: day.percent + '%' }"></view>
                <text class="trend-label">{{ day.label }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 金币商店展示层：分组陈列全部消费项；金币直接读 userStore，买完即时刷新 -->
    <view v-if="showShop" class="shop-layer-mask" @tap="closeShop">
      <view class="shop-layer" @tap.stop>
        <view class="shop-layer-head">
          <text class="shop-layer-title">🪙 金币商店</text>
          <text class="shop-layer-coins">余额 {{ userStore.coins }}</text>
          <text class="shop-layer-close" @tap="closeShop">✕</text>
        </view>
        <scroll-view scroll-y class="shop-layer-scroll">
          <!-- 徽章：一次性购买，买完可切换佩戴 -->
          <view class="shop-group">
            <view class="shop-group-head">
              <text class="shop-group-title">🏅 徽章</text>
              <text class="shop-group-meta">已拥有 {{ ownedBadgeCount }}/{{ shopItems.length }}</text>
            </view>
            <view class="shop-list">
              <view v-for="item in shopItems" :key="item.id" class="shop-row">
                <view class="shop-row-thumb"><text class="shop-row-emoji">{{ item.icon }}</text></view>
                <view class="shop-row-info">
                  <text class="shop-row-name">{{ item.name }}</text>
                  <text class="shop-row-sub">{{ item.desc }}</text>
                </view>
                <view v-if="!isOwned(item.id)" class="shop-row-price" :class="{ poor: store.user.coins < item.price }">
                  <text class="shop-row-price-num">{{ item.price }}</text>
                  <text class="shop-row-price-unit">金币</text>
                </view>
                <text v-else class="shop-row-owned">已拥有</text>
                <view
                  class="shop-btn"
                  :class="{ active: userStore.activeBadge === item.id, disabled: !isOwned(item.id) && store.user.coins < item.price }"
                  @tap="isOwned(item.id) ? equip(item.id) : buy(item)"
                >
                  <text v-if="isOwned(item.id)" class="shop-btn-state">{{ userStore.activeBadge === item.id ? '使用中' : '佩戴' }}</text>
                  <text v-else class="shop-btn-state" :class="{ poor: store.user.coins < item.price }">{{ store.user.coins < item.price ? '金币不足' : '购买' }}</text>
                </view>
              </view>
            </view>
          </view>

          <!-- 伙伴装扮：金币直购或集卡解锁，买完可直接穿戴 -->
          <view class="shop-group">
            <view class="shop-group-head">
              <text class="shop-group-title">👗 伙伴装扮</text>
              <text class="shop-group-meta">已拥有 {{ ownedOutfitCount }}/{{ companionOutfits.length }} · 集齐 5 张卡可免费解锁</text>
            </view>
            <view class="shop-list">
              <view v-for="item in companionOutfits" :key="item.outfitId" class="shop-row">
                <view class="shop-row-thumb">
                  <image class="shop-row-img" :src="outfitImage(item.outfitId)" mode="aspectFit" />
                </view>
                <view class="shop-row-info">
                  <text class="shop-row-name">{{ item.name }}</text>
                  <text class="shop-row-sub">{{ item.owned ? '已拥有' : '收藏装扮' }}</text>
                </view>
                <view v-if="!item.owned" class="shop-row-price" :class="{ poor: userStore.coins < item.price }">
                  <text class="shop-row-price-num">{{ item.price }}</text>
                  <text class="shop-row-price-unit">金币</text>
                </view>
                <text v-else class="shop-row-owned">已拥有</text>
                <view
                  class="shop-btn"
                  :class="{ active: userStore.companionOutfits.wearing === item.outfitId, disabled: !item.owned && userStore.coins < item.price }"
                  @tap="item.owned ? wearOutfit(item) : buyOutfit(item)"
                >
                  <text v-if="item.owned" class="shop-btn-state">{{ userStore.companionOutfits.wearing === item.outfitId ? '使用中' : '穿戴' }}</text>
                  <text v-else class="shop-btn-state" :class="{ poor: userStore.coins < item.price }">{{ userStore.coins < item.price ? '金币不足' : '购买' }}</text>
                </view>
              </view>
            </view>
          </view>

          <!-- 伙伴角色：与装扮分槽，可同时生效 -->
          <view class="shop-group">
            <view class="shop-group-head">
              <text class="shop-group-title">🧑‍🚀 伙伴角色</text>
              <text class="shop-group-meta">已拥有 {{ ownedCharacterCount }}/{{ companionCharacters.length }} · 佩戴后金币 +5%</text>
            </view>
            <view class="shop-list">
              <view v-for="item in companionCharacters" :key="item.id" class="shop-row">
                <view class="shop-row-thumb">
                  <image class="shop-row-img" :src="characterImage(item.image)" mode="aspectFit" />
                </view>
                <view class="shop-row-info">
                  <text class="shop-row-name">{{ item.name }}</text>
                  <text class="shop-row-sub">{{ item.owned ? '已拥有' : '佩戴后金币 +5%' }}</text>
                </view>
                <view v-if="!item.owned" class="shop-row-price" :class="{ poor: userStore.coins < item.price }">
                  <text class="shop-row-price-num">{{ item.price }}</text>
                  <text class="shop-row-price-unit">金币</text>
                </view>
                <text v-else class="shop-row-owned">已拥有</text>
                <view
                  class="shop-btn"
                  :class="{ active: item.wearing, disabled: !item.owned && userStore.coins < item.price }"
                  @tap="pickCharacter(item)"
                >
                  <text v-if="item.owned" class="shop-btn-state">{{ item.wearing ? '使用中' : '穿戴' }}</text>
                  <text v-else class="shop-btn-state" :class="{ poor: userStore.coins < item.price }">{{ userStore.coins < item.price ? '金币不足' : '购买' }}</text>
                </view>
              </view>
            </view>
          </view>

          <!-- 典藏商店：只卖外观，按季分批上架，未上架只展示不可购买 -->
          <view class="shop-group">
            <view class="shop-group-head">
              <text class="shop-group-title">🏛 典藏商店</text>
              <text class="shop-group-meta">已拥有 {{ ownedShopCount }}/{{ shopList.length }} · 第 {{ shopSeason }} 季</text>
            </view>
            <view class="shop-list">
              <view v-for="item in shopList" :key="item.id" class="shop-row">
                <view class="shop-row-thumb"><text class="shop-row-emoji">{{ item.icon }}</text></view>
                <view class="shop-row-info">
                  <text class="shop-row-name">{{ item.name }}</text>
                  <text class="shop-row-sub">{{ item.available ? item.desc : ('第 ' + item.season + ' 季上架') }}</text>
                </view>
                <view v-if="!item.owned && item.available" class="shop-row-price" :class="{ poor: store.user.coins < item.price }">
                  <text class="shop-row-price-num">{{ item.price }}</text>
                  <text class="shop-row-price-unit">金币</text>
                </view>
                <text v-else-if="item.owned" class="shop-row-owned">已拥有</text>
                <text v-else class="shop-row-owned">未上架</text>
                <view
                  class="shop-btn"
                  :class="{ active: isShopActive(item), disabled: (!item.owned && (!item.available || store.user.coins < item.price)) }"
                  @tap="onShopTap(item)"
                >
                  <text class="shop-btn-state" :class="{ poor: !item.owned && item.available && store.user.coins < item.price }">{{ shopBtnText(item) }}</text>
                </view>
              </view>
            </view>
          </view>

        </scroll-view>
      </view>
    </view>

    <!-- 学习伙伴弹层 -->
    <view v-if="showCompanion" class="companion-mask" @tap="closeCompanion">
      <view class="companion-panel" @tap.stop>
        <view class="companion-head">
          <image class="companion-head-avatar" src="/static/companion/guide-avatar.webp" mode="aspectFill" />
          <view class="companion-head-info">
            <text class="companion-name">星芽 · 学习伙伴</text>
            <text class="companion-sub">Lv.{{ userStore.companionLevel }} {{ companionLevelTitle }} · {{ companionMoodText }}</text>
            <text class="companion-sub2">金币 {{ userStore.coins }}</text>
          </view>
          <image class="companion-mood-face" :key="companionMoodFace" :src="companionMoodFace" mode="aspectFit" />
          <text class="companion-close" @tap="closeCompanion">✕</text>
        </view>
        <scroll-view scroll-y class="companion-scroll">
          <view v-if="decayNotice" class="companion-notice">
            <text class="companion-notice-text">{{ decayNotice }}</text>
            <text class="companion-notice-close" @tap="decayNotice = ''">✕</text>
          </view>
          <view class="companion-hero-wrap" :class="{ 'is-away': outingUsed > 0 }" @tap="pokeHero">
            <view class="companion-hero" :class="{ 'is-poked': heroPoked }">
              <PartnerAvatar :w="327" :h="327" view="full" :mood="userStore.companionMood.value" :layers="previewLayers" :legacy-src="companionHeroSrc" />
            </view>
            <text v-if="heroPoked" class="companion-hero-heart">❤</text>
            <text v-if="wornOutfitName" class="companion-hero-tag">当前形象 · {{ wornOutfitName }}</text>
            <text class="companion-hero-status">{{ expeditionStatusText }}</text>
          </view>
          <view class="companion-bars">
            <view class="companion-bar-row">
              <image class="companion-bar-icon" src="/static/companion/icon-mood.webp" mode="aspectFit" />
              <text class="companion-bar-label">心情</text>
              <view class="companion-bar"><view class="companion-bar-fill mood" :style="{ width: userStore.companionMood.value + '%' }"></view></view>
              <text class="companion-bar-value">{{ userStore.companionMood.value }}/100</text>
            </view>
            <view class="companion-bar-row">
              <image class="companion-bar-icon" src="/static/companion/icon-exp.webp" mode="aspectFit" />
              <text class="companion-bar-label">升级</text>
              <view class="companion-bar"><view class="companion-bar-fill exp" :style="{ width: companionLevelPercent + '%' }"></view></view>
              <text class="companion-bar-value">{{ userStore.companionLevel >= 5 ? '已满级' : userStore.companionExp + '/' + companionNextExp }}</text>
            </view>
          </view>
          <text v-if="companionExpLeft > 0" class="companion-exp-hint">距 Lv.{{ userStore.companionLevel + 1 }} 还差 {{ companionExpLeft }} 经验</text>
          <view v-if="userStore.companionMood.value < 40" class="companion-warning">
            <text>心情低于 40：出游带回知识卡概率降到 40%，伴手礼概率升到 30%</text>
          </view>

          <view class="companion-actions-wrap">
            <image class="companion-actions-bg" src="/static/companion/scene-expedition.webp" mode="aspectFill" />
            <view class="companion-actions">
              <view class="companion-action" :class="{ disabled: !canFeed }" @tap="doFeed">
                <image class="companion-action-icon" src="/static/companion/icon-coin.webp" mode="aspectFit" />
                <text class="companion-action-title">喂饼干</text>
                <text class="companion-action-sub">{{ feedSubText }}</text>
              </view>
              <view class="companion-action" :class="{ disabled: !canOuting }" @tap="doOuting">
                <image class="companion-action-icon" src="/static/companion/icon-expedition.webp" mode="aspectFit" />
                <text class="companion-action-title">伙伴出游</text>
                <text class="companion-action-sub">{{ outingSubText }}</text>
              </view>
            </view>
          </view>

          <view class="companion-tip">
            <text>当日答题并喂食后才能出游；免费 1 次，付费 6 次共 300 金币（25/35/45/55/65/75）。</text>
          </view>
          <view class="companion-target">
            <text class="companion-target-label">保底定向</text>
            <picker class="companion-target-picker" :range="targetLabels" :value="targetIndex" @change="onTargetChange">
              <text class="companion-target-value">{{ targetGroupItem.short }} · {{ targetGroupItem.name }} ▾</text>
            </picker>
            <text class="companion-target-pity">{{ pityLeft > 0 ? '再 ' + pityLeft + ' 次付费必出' : '下次付费必出' }}</text>
          </view>

          <view class="companion-section">
            <view class="companion-section-head">
              <view class="companion-section-label">
                <image class="companion-section-icon" src="/static/companion/icon-card.webp" mode="aspectFit" />
                <text class="companion-section-title">知识卡片收集 {{ companionOwnedCount }}/{{ companionCardTotal }}</text>
              </view>
              <text class="companion-section-sub">答题解锁 · 重复卡转 20 金币</text>
            </view>
            <view class="companion-groups">
              <view v-for="group in companionUnlockGroups" :key="group.key" class="companion-group">
                <text class="companion-group-name">{{ group.short }}</text>
                <view class="companion-group-bar"><view class="companion-group-fill" :style="{ width: Math.min(100, group.owned * 20) + '%' }"></view></view>
                <text class="companion-group-count">{{ group.owned }}/5</text>
                <text class="companion-group-state">{{ group.unlocked ? '已解锁' : '未解锁' }}</text>
              </view>
            </view>
          </view>

          <view class="companion-section">
            <view class="companion-section-head">
              <view class="companion-section-label">
                <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
                <text class="companion-section-title">伙伴装扮</text>
              </view>
              <text class="companion-section-sub">集齐 5 张不同卡或直购解锁</text>
            </view>
            <view class="companion-outfits">
              <view
                v-for="item in companionOutfits"
                :key="item.outfitId"
                class="companion-outfit"
                :class="{ locked: !item.owned, active: userStore.companionOutfits.wearing === item.outfitId }"
                @tap="item.owned ? wearOutfit(item) : goShop()"
              >
                <view class="companion-outfit-thumb">
                  <image class="companion-outfit-img" :src="outfitImage(item.outfitId)" mode="widthFix" />
                </view>
                <image v-if="!item.owned" class="companion-outfit-lock" src="/static/companion/icon-lock.webp" mode="aspectFit" />
                <text class="companion-outfit-name">{{ item.name }}</text>
                <text class="companion-outfit-state">{{ item.owned ? (userStore.companionOutfits.wearing === item.outfitId ? '使用中' : '点击穿戴') : '去商店解锁' }}</text>
              </view>
            </view>
          </view>

          <!-- 自由搭配：7 个可购槽位，点已拥有立即穿，点未拥有先试穿再购买 -->
          <view class="companion-section">
            <view class="companion-section-head">
              <view class="companion-section-label">
                <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
                <text class="companion-section-title">自由搭配</text>
              </view>
              <view class="partner-mini">
                <text class="partner-mini-label">答题页预览</text>
                <PartnerAvatar :w="44" :h="64" view="head" :mood="userStore.companionMood.value" :layers="previewLayers" legacy-src="/static/companion/guide-avatar.webp" />
              </view>
            </view>
            <view v-if="previewItem" class="partner-buybar">
              <text class="partner-buybar-text">试穿 {{ previewItem.item.name }} · {{ previewItem.item.price }} 金币</text>
              <text class="partner-buybar-btn" @tap="confirmLayer">购买</text>
              <text class="partner-buybar-cancel" @tap="previewItem = null">取消</text>
            </view>
            <view v-for="row in wardrobeRows" :key="row.slot" class="partner-slot">
              <text class="partner-slot-name">{{ row.name }}</text>
              <scroll-view scroll-x class="partner-slot-scroll">
                <view class="partner-chips">
                  <view
                    v-for="item in row.items"
                    :key="item.id"
                    class="partner-chip"
                    :class="{ active: isWorn(row.slot, item.id), owned: layerOwned(item.id) }"
                    @tap="pickLayer(row.slot, item)"
                  >
                    <view class="partner-chip-thumb">
                      <view v-if="item.bg" class="partner-swatch" :style="{ backgroundImage: item.bg }"></view>
                      <view v-else-if="item.color" class="partner-swatch" :style="{ backgroundColor: item.color }"></view>
                      <image v-else class="partner-thumb-img" :src="item.thumb" :style="thumbStyle(item, 40)" mode="scaleToFill" />
                    </view>
                    <text class="partner-chip-name">{{ item.name }}</text>
                    <text class="partner-chip-state">{{ isWorn(row.slot, item.id) ? '使用中' : layerOwned(item.id) ? '已拥有' : item.price + ' 金币' }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>
          </view>

          <view class="companion-section">
            <view class="companion-section-head">
              <view class="companion-section-label">
                <image class="companion-section-icon" src="/static/companion/icon-outfit.webp" mode="aspectFit" />
                <text class="companion-section-title">伙伴角色</text>
              </view>
              <text class="companion-section-sub">直购解锁 · 与装扮分槽，可同时生效</text>
            </view>
            <view class="companion-outfits">
              <view
                v-for="item in companionCharacters"
                :key="item.id"
                class="companion-outfit"
                :class="{ locked: !item.owned, active: item.wearing }"
                @tap="item.owned ? pickCharacter(item) : goShop()"
              >
                <view class="companion-outfit-thumb">
                  <image class="companion-outfit-img" :src="characterImage(item.image)" mode="widthFix" />
                </view>
                <image v-if="!item.owned" class="companion-outfit-lock" src="/static/companion/icon-lock.webp" mode="aspectFit" />
                <text class="companion-outfit-name">{{ item.name }}</text>
                <text class="companion-outfit-state">{{ item.owned ? (item.wearing ? '使用中 · 金币+5%' : '点击穿戴 · 金币+5%') : '去商店解锁 · 金币+5%' }}</text>
              </view>
            </view>
          </view>

          <view class="companion-section">
            <view class="companion-section-head">
              <view class="companion-section-label">
                <image class="companion-section-icon" src="/static/companion/icon-passive.webp" mode="aspectFit" />
                <text class="companion-section-title">被动 · 陪读专注</text>
              </view>
              <text class="companion-section-sub">{{ passiveActive ? '生效中' : '未解锁' }}</text>
            </view>
            <text class="companion-passive">徽章「连击大师」：金币 +10%，Lv5 提升至 +20%；Lv3 +5%，佩戴角色 +5%，当前合计 +{{ coinBonusPercent }}%。</text>
            <text class="companion-passive">Lv2 出游出卡率 +5% · Lv4 心情日衰减 20→15 · 每关 +5、每答对 +1 伙伴经验。</text>
          </view>

          <view v-if="userStore.companionExpedition.last" class="companion-last">
            <text class="companion-last-title">上次出游</text>
            <text class="companion-last-text">{{ lastOutingText }}</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 错题本弹窗 -->
    <view class="popup-mask" v-if="showWrongList" @tap="showWrongList = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">错题本 ({{ store.wrongQuestions.length }})</text>
          <text class="practice-btn" @tap="startWrongPractice()" v-if="store.wrongQuestions.length > 0">
            {{ store.wrongQuestions.length > WRONG_RETRY_LIMIT ? '重练 ' + WRONG_RETRY_LIMIT + ' 题' : '全部重练' }}
          </text>
          <text class="close-btn" @tap="showWrongList = false">✕</text>
        </view>
        <!-- 错题重练卷：整本错题集中重做，20 题 / 10 分钟；不足 8 题不给进 -->
        <view
          class="retry-paper-entry"
          :class="{ disabled: retryPoolSize < RETRY_MIN_SIZE }"
          @tap="startRetryPaper"
        >
          <view class="retry-paper-main">
            <text class="retry-paper-title">错题重练卷</text>
            <text class="retry-paper-desc">20 题 / 10 分钟 · 跨册集中重做</text>
          </view>
          <text class="retry-paper-count">
            {{ retryPoolSize < RETRY_MIN_SIZE ? '还差 ' + (RETRY_MIN_SIZE - retryPoolSize) + ' 题' : '可出卷 ' + retryPoolSize + ' 题' }}
          </text>
          <text class="retry-paper-arrow">›</text>
        </view>
        <text v-if="store.wrongQuestions.length > 0" class="wrong-rule-tip">
          连对 {{ WRONG_MASTER_STREAK }} 次自动移出，答错重新计数；也可手动移除或点「已掌握」
        </text>
        <view v-if="causeDistribution.items.length > 0" class="cause-dist">
          <text class="cause-dist-title">错因分布 · 单类满 {{ causeDistribution.min }} 题才显示</text>
          <view class="cause-dist-row">
            <view v-for="it in causeDistribution.items" :key="it.cause" class="cause-dist-item">
              <text class="cause-dist-label">{{ it.label }}</text>
              <text class="cause-dist-num">{{ it.count }} · {{ it.percent }}%</text>
            </view>
          </view>
        </view>
        <scroll-view scroll-y class="wrong-scroll">
          <view v-if="store.wrongQuestions.length === 0" class="empty-state">
            <EmptyState compact image="/static/art/empty/no-wrong-questions.webp" emoji="📭" title="还没有错题" desc="继续保持，答对更多题目" />
          </view>
          <view v-else>
            <view v-for="group in wrongGroups" :key="group.key" class="wrong-group">
              <view class="wrong-group-header">
                <text class="wrong-group-title">{{ group.title }} · {{ group.questions.length }} 题</text>
                <text class="practice-btn" @tap="startWrongPractice(group)">
                  {{ group.questions.length > WRONG_RETRY_LIMIT ? '重练本课 ' + WRONG_RETRY_LIMIT + ' 题' : '重练本课' }}
                </text>
              </view>
              <view
                v-for="(question, index) in group.questions"
                :key="question.id || index"
                class="wrong-item"
              >
                <view class="wrong-item-header">
                  <text class="wrong-type-tag" :class="question.type">{{ typeLabel(question.type) }}</text>
                  <text class="delete-btn" @tap="removeWrongQuestion(question.id)">X</text>
                </view>
                <text class="wrong-question">{{ question.content }}</text>
                <text class="wrong-answer">正确答案: {{ formatAnswer(question) }}</text>
                <text v-if="question.explanation" class="wrong-explanation">{{ question.explanation }}</text>
                <view class="wrong-item-actions">
                  <text class="streak-info">连对 {{ store.wrongReplayStreaks[question.id] || 0 }}/{{ WRONG_MASTER_STREAK }}</text>
                  <text class="master-btn" @tap="markMastered(question)">✓ 已掌握</text>
                </view>
                <view class="wrong-cause-row">
                  <text class="wrong-cause-label" :class="{ dim: causeResult(question).cause === 'insufficient' }">{{ causeText(question) }}</text>
                  <text class="wrong-cause-alt" @tap="cycleCauseExit(question)">换一种</text>
                  <text class="wrong-cause-exit" @tap="runCauseExit(question)">{{ causeExitLabel(question) }}</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
    <!-- 我的摘录：按册分组，点条目跳原卡并定位到那一块 -->
    <view class="popup-mask" v-if="showNotes" @tap="showNotes = false">
      <view class="popup-bottom" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">我的摘录 ({{ noteTotal }})</text>
          <text class="close-btn" @tap="showNotes = false">✕</text>
        </view>
        <scroll-view scroll-y class="notes-scroll">
          <view v-if="noteTotal === 0" class="notes-empty">
            <text class="notes-empty-emoji">📝</text>
            <text class="notes-empty-title">还没写过摘录</text>
            <text class="notes-empty-desc">打开任意知识卡，点块右侧的「记」写一句</text>
            <text class="notes-empty-btn" @tap="goAtlasFromNotes">去知识图鉴</text>
          </view>
          <view v-else>
            <view v-for="group in noteGroups" :key="group.key" class="notes-group">
              <text class="notes-group-title">{{ group.title }} · {{ group.items.length }} 条</text>
              <view v-for="item in group.items" :key="item.key" class="note-item" @tap="openNoteSource(item)">
                <view class="note-item-head">
                  <text class="note-item-name">{{ item.cardName }}</text>
                  <text class="note-item-time">{{ item.time }}</text>
                </view>
                <text class="note-item-text">{{ item.text }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, reactive, onMounted, onUnmounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useSettingsStore } from '../../stores/settings'
import { useUserStore, COIN_BADGES } from '../../stores/user'
import { THEME_OPTIONS } from '../../utils/theme'
import { dataManager } from '../../utils/dataManager'
import { typeNames } from '../../utils/questionConfig'
import { WRONG_MASTER_STREAK, WRONG_RETRY_LIMIT } from '../../utils/constants'
import { RETRY_MIN_SIZE } from '../../utils/reviewQueue'
import { getVolumeLabel, getVolumeTitle, getLastVolumeTitle, getSubjectLabel } from '../../utils/volumeTitle'
import { SHOP_CURRENT_SEASON, getShopItems, THEME_CLASS } from '../../utils/shop'
import { buildCardTitleState } from '../../utils/cardTitle'
import { LEVEL_TITLE_OFF, LEVEL_TITLE_AUTO, LEVEL_TITLES as LEVEL_IDENTITY_TITLES, resolveLevelTitle, getLevelFrame, isMaxLevel } from '../../utils/levelIdentity'
import { ATLAS_TOTAL } from '../../utils/knowledgeAtlas'
import { buildWeeklyList, getWeekStudyDays } from '../../utils/weeklyTasks'
import { getLocalDateKey } from '../../utils/dailyQuiz'
import {
  OUTFIT_GROUPS,
  COMPANION_CHARACTERS,
  OUTING_COSTS,
  OUTING_MAX,
  LEVEL_THRESHOLDS,
  FEED_COST,
  FEED_MAX,
  groupProgress,
  getCardPool,
  getCardPackGroups,
  moodLabel,
  passiveBonus
} from '../../utils/companion'
import { WARDROBE_SLOTS, SLOT_NAMES, itemsOfSlot, thumbStyle } from '../../utils/partnerItems'
import { lookHasLayers } from '../../utils/partnerCatalog'
import PartnerAvatar from '../../components/PartnerAvatar.vue'
import { unlockCardsFromProgress, countOwnedCards } from '../../utils/cardUnlock'
import { countAllNotes } from '../../utils/cardNotes'
import { questionBelongsToCard } from '../../utils/cardContent'
import { getWrongCause, buildCauseContext, getCauseDistribution, CAUSE_META } from '../../utils/wrongCause'
import { getMetricsSummary, buildMetricsExport, formatSec, METRICS_RULES } from '../../utils/metrics'
import { applyReportSwitch } from '../../utils/uploadQueue'
import { isReportEnabled } from '../../utils/collectionConfig'
import { generateWeeklySnapshot, readLastSnapshotMeta } from '../../utils/weeklySnapshot'
import { recordEvent } from '../../utils/eventLog'
import { parseQuestionLesson } from '../../utils/masteryHeat'
import { buildChapterTag, parseLevelId } from '../../utils/levelUtils'
import EmptyState from '../../components/EmptyState.vue'
// #ifdef H5 || MP-WEIXIN
import { getSyncState, onSyncStateChange, signIn, signOut, syncNow, overwriteStudyDate, getBackupInfo, restoreFromBackup, hasDamagedStorage } from '../../utils/cloudSync'
// #endif

const store = useGameStore()
const settingsStore = useSettingsStore()
const userStore = useUserStore()
const themeOptions = THEME_OPTIONS
const chooseTheme = (mode) => {
  userStore.setThemeMode(mode)
}
const showWrongList = ref(false)
const showNotes = ref(false)
// 错题重练卷可出卷题数：错题本 + 队列里答错过的题，去重后计入
const retryPoolSize = computed(() => store.getRetryPoolIds().length)

// 个人页称号：读最近打开册的快照；无记录时显示最基础一级
const DEFAULT_TITLE = {
  label: getVolumeLabel('history', 'upper'),
  title: getVolumeTitle(0, 0),
  stars: 0,
  maxStars: 0
}
const volumeTitleState = ref(getLastVolumeTitle() || DEFAULT_TITLE)
const refreshVolumeTitle = () => {
  volumeTitleState.value = getLastVolumeTitle() || DEFAULT_TITLE
}

// 收藏称号：25 册 + 5 学科，只读 owned；佩戴最多 1 个，空串回落到星数称号
const titleSheetOpen = ref(false)
const titleState = computed(() => buildCardTitleState(userStore.companionCards.owned))
const equippedTitle = computed(() => {
  const id = userStore.activeCardTitle
  if (!id) return null
  const item = titleState.value.titlesById[id]
  return item && item.complete ? item : null
})
// 展示优先级：等级称号 > 收藏称号 > 星数称号，同一时刻只展示一个
const titleSource = computed(() => {
  if (levelTitle.value) return '等级'
  return equippedTitle.value ? '收藏' : '星数'
})
const displayTitleName = computed(() => {
  if (levelTitle.value) return levelTitle.value.name
  return equippedTitle.value ? equippedTitle.value.name : volumeTitleState.value.title
})
const openTitleSheet = () => { titleSheetOpen.value = true }
const closeTitleSheet = () => { titleSheetOpen.value = false }
const pickTitle = (item) => {
  if (!item) return
  if (!item.complete) {
    uni.showToast({ title: `集齐 ${item.remaining} 张后获得`, icon: 'none' })
    return
  }
  const same = userStore.activeCardTitle === item.id
  userStore.equipCardTitle(same ? '' : item.id)
  // 佩戴收藏称号时关闭等级称号；取消佩戴则回到等级称号自动取最高
  if (same) userStore.setLevelTitle(LEVEL_TITLE_AUTO)
  else useCardTitleSlot()
  uni.showToast({ title: same ? '已取消佩戴' : `已佩戴「${item.name}」`, icon: 'none' })
}
onShow(() => {
  refreshVolumeTitle()
  reportEnabled.value = isReportEnabled()
  // 备份概况与损坏检测每次进入都重算：备份可能由登录覆盖写入
  refreshBackupState()
  // 进入个人页即按本地日结算：跨天衰减与每日次数重置，入口卡显示的是当天状态
  captureSettle(userStore.settleCompanion(store.getTodayStr(), store.achievements.includes('combo_master')))
  // 知识卡答题解锁：只补卡与成套记录，不发金币
  userStore.settleCardSets()
  const cardUnlock = unlockCardsFromProgress(store, userStore)
  if (cardUnlock && cardUnlock.count > 0) {
    uni.showToast({ title: `答题解锁 ${cardUnlock.count} 张知识卡`, icon: 'none' })
  }
})

// 知识图鉴：已收录按实际拥有计数，与首页、图鉴页同一口径
const atlasProgress = computed(() => ({
  collected: countOwnedCards(userStore.companionCards && userStore.companionCards.owned),
  total: ATLAS_TOTAL
}))
const openKnowledgeAtlas = () => {
  uni.navigateTo({ url: '/packageQuiz/knowledge-atlas/knowledge-atlas' })
}

// 我的摘录：卡面笔记按册分组，点条目跳原卡并定位到那一块
const noteTotal = computed(() => countAllNotes(userStore.cardNotes))
const noteGroups = computed(() => {
  const notes = userStore.cardNotes || {}
  const groups = []
  const byKey = {}
  getCardPool().forEach((card) => {
    const blocks = notes[card.id]
    if (!blocks) return
    Object.keys(blocks).forEach((blockId) => {
      const note = blocks[blockId]
      if (!note || !note.text) return
      let group = byKey[`${card.subject}:${card.volume}`]
      if (!group) {
        group = {
          key: `${card.subject}:${card.volume}`,
          title: `${card.subjectName} · ${card.volumeName}`,
          items: []
        }
        byKey[group.key] = group
        groups.push(group)
      }
      const date = new Date(note.at)
      const pad = (n) => (n < 10 ? '0' + n : '' + n)
      group.items.push({
        key: `${card.id}:${blockId}`,
        subject: card.subject,
        volume: card.volume,
        chapter: card.chapter,
        blockId,
        cardName: card.name,
        text: note.text,
        at: note.at,
        time: `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
      })
    })
  })
  groups.forEach((group) => group.items.sort((a, b) => b.at - a.at))
  return groups
})
const openNoteSource = (item) => {
  showNotes.value = false
  uni.navigateTo({
    url: `/packageQuiz/knowledge-atlas/knowledge-atlas?subject=${item.subject}&volume=${item.volume}&chapter=${item.chapter}&block=${item.blockId}`
  })
}
const goAtlasFromNotes = () => {
  showNotes.value = false
  openKnowledgeAtlas()
}

// 周常任务：入口前置到个人页，进度按自然周派生
const weeklySummary = computed(() => buildWeeklyList(store))
const weeklyDone = computed(() => weeklySummary.value.tasks.filter(t => t.done).length)
const weeklyTotal = computed(() => weeklySummary.value.tasks.length)
const openWeeklyTasks = () => {
  uni.navigateTo({ url: '/packageQuiz/weekly/weekly' })
}

const openParentReport = () => {
  uni.navigateTo({ url: '/packageQuiz/parent-report/parent-report' })
}

const openOfflineBooks = () => {
  uni.navigateTo({ url: '/packageQuiz/offline-books/offline-books' })
}

// 已可离线册数：直接数 SW 缓存里的分册文件（不含 .index），与离线页同口径
const offlineBooks = ref(0)
onMounted(async () => {
  try {
    const keys = (await caches.keys()).filter((k) => k.indexOf('shikong-yinji-') === 0)
    if (!keys.length) return
    const cache = await caches.open(keys[0])
    offlineBooks.value = (await cache.keys()).filter((r) => r.url.indexOf('/static/quiz/') !== -1 && r.url.indexOf('.index.') === -1).length
  } catch (e) {
    /* 无 Cache Storage 时保持 0 */
  }
})

// 周报口径的学习天数：答题历史日期 ∪ 签到日期 ∪ 最近学习日（冲刺只写最近学习日）
const reportDays = computed(() => getWeekStudyDays(store, userStore.lastStudyDate))

// 学习数据上报：状态即时反映，关闭时停表并清空队列
const reportEnabled = ref(isReportEnabled())
const toggleReportSwitch = () => {
  const enabled = reportEnabled.value
  uni.showModal({
    title: '学习数据上报',
    content: '按天汇总答题数与学习时长，写入本机账号绑定的数据表。不含姓名、笔记与题目原文。',
    confirmText: enabled ? '关闭上报' : '开启上报',
    cancelText: '取消',
    success: (res) => {
      if (!res.confirm) return
      const next = !enabled
      applyReportSwitch(next)
      reportEnabled.value = next
      uni.showToast({ title: next ? '已开启上报' : '已关闭上报', icon: 'none' })
    }
  })
}

// 金币商店：商品固定 3 款，购买幂等（已拥有直接返回，不重复扣币）
const shopItems = COIN_BADGES
const activeBadgeItem = computed(() => COIN_BADGES.find((b) => b.id === userStore.activeBadge) || null)
const isOwned = (id) => userStore.ownedBadges.includes(id)

const poorToast = (price) => {
  uni.showToast({ title: `金币不足 · 差 ${price - userStore.coins}`, icon: 'none' })
}

const buy = (item) => {
  if (userStore.coins < item.price) {
    poorToast(item.price)
    return
  }
  const result = userStore.buyBadge(item.id)
  if (result === 'ok') uni.showToast({ title: `已获得 ${item.name}`, icon: 'none' })
  if (result === 'poor') poorToast(item.price)
}

const equip = (id) => {
  userStore.equipBadge(id)
}

// 伙伴装扮直购：事务内判重扣费，买完直接穿上
const buyOutfit = (item) => {
  if (userStore.coins < item.price) {
    poorToast(item.price)
    return
  }
  const result = userStore.buyCompanionOutfit(item.outfitId)
  if (result.ok && result.reason === 'buy') {
    uni.showToast({ title: `已解锁 ${item.name}`, icon: 'none' })
  }
  if (result.reason === 'poor') poorToast(item.price)
}

// ==================== 学习伙伴 ====================
const showCompanion = ref(false)
// 金币商店：独立展示层，个人页只留入口；喂养/出游仍走伙伴弹层，不受影响
const showShop = ref(false)
const openShop = () => { showShop.value = true }
const closeShop = () => { showShop.value = false }
// 伙伴弹层里未拥有的装扮/角色统一去商店买，避免两处消费入口
const goShop = () => {
  showCompanion.value = false
  showShop.value = true
}
const todayKey = () => store.getTodayStr()
const hasComboMaster = computed(() => store.achievements.includes('combo_master'))
const LEVEL_TITLES = ['初识', '熟悉', '默契', '信赖', '同行']
const companionLevelTitle = computed(() => LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, userStore.companionLevel - 1)])
const companionMoodText = computed(() => moodLabel(userStore.companionMood.value))
const companionMoodFace = computed(() => {
  const v = userStore.companionMood.value
  if (v < 20) return '/static/companion/guide-tired.webp'
  if (v < 40) return '/static/companion/guide-low.webp'
  if (v >= 80) return '/static/companion/guide-happy.webp'
  return '/static/companion/guide-calm.webp'
})
const companionGroupState = computed(() => groupProgress(userStore))
const companionUnlockGroups = computed(() => OUTFIT_GROUPS.map((g) => {
  const item = companionGroupState.value[g.key] || { owned: 0, total: 0 }
  return { ...g, owned: item.owned, total: item.total, unlocked: item.owned >= 5 }
}))
const companionOutfits = computed(() => OUTFIT_GROUPS.map((g) => ({
  ...g,
  owned: userStore.companionOutfits.owned.includes(g.outfitId)
})))
// 新增角色：独立角色槽 wearingCharacter，与装扮槽 wearing 同时生效
const companionCharacters = computed(() => COMPANION_CHARACTERS.map((c) => ({
  ...c,
  owned: userStore.companionOutfits.owned.includes(c.id),
  wearing: userStore.companionOutfits.wearingCharacter === c.id
})))
// 商店分组汇总：入口与组头统一展示「已拥有/总数」
const ownedBadgeCount = computed(() => shopItems.filter((i) => isOwned(i.id)).length)
const ownedOutfitCount = computed(() => companionOutfits.value.filter((i) => i.owned).length)
const ownedCharacterCount = computed(() => companionCharacters.value.filter((i) => i.owned).length)

// 版本号由 vite define 注入（只含 version 字符串），发版只改三处，这里不手工维护
const appVersion = __APP_VERSION__
// 题库数据版本：直接读运行时清单缓存，排查「外壳新、题库旧」时一眼可见
const quizVersion = ref('')
try {
  const raw = uni.getStorageSync('ste_quiz_manifest_v1')
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (parsed && parsed.version) quizVersion.value = String(parsed.version)
} catch (e) {
  /* 首次启动还没落清单时显示待同步 */
}

// 调试日期入口：版本号 1.5 秒内连点 7 次切换，普通用户路径不出现
let versionTapCount = 0
let versionTapTimer = null
const debugToday = computed(() => (store.isDebugMode ? store.getTodayStr() : ''))
const handleVersionTap = () => {
  versionTapCount += 1
  if (versionTapTimer) clearTimeout(versionTapTimer)
  versionTapTimer = setTimeout(() => {
    versionTapCount = 0
    versionTapTimer = null
  }, 1500)
  if (versionTapCount < 7) return
  versionTapCount = 0
  clearTimeout(versionTapTimer)
  versionTapTimer = null
  if (store.isDebugMode) {
    store.exitDebugMode()
    uni.showToast({ title: '调试日期已关闭', icon: 'none' })
  } else {
    store.enterDebugMode()
    uni.showToast({ title: '调试日期已开启', icon: 'none' })
  }
}
// 出游保底定向组：原生 picker 选择，写入 companionExpedition.targetGroup
const targetGroups = getCardPackGroups()
const targetLabels = targetGroups.map((g) => `${g.short} · ${g.name}`)
const targetIndex = computed(() => {
  const key = userStore.companionExpedition.targetGroup
  const idx = targetGroups.findIndex((g) => g.key === key)
  return idx < 0 ? 0 : idx
})
const targetGroupItem = computed(() => targetGroups[targetIndex.value])
const pityLeft = computed(() => {
  const pity = Number(userStore.companionExpedition.pity) || 0
  return Math.max(0, 3 - pity)
})
const onTargetChange = (e) => {
  const index = Number(e.detail.value) || 0
  userStore.setExpeditionTarget(targetGroups[index].key)
}
const companionOwnedCount = computed(() => userStore.companionCards.owned.length)
const companionCardTotal = getCardPool().length
const companionNextExp = computed(() => {
  const level = userStore.companionLevel
  return level >= 5 ? LEVEL_THRESHOLDS[4] : LEVEL_THRESHOLDS[level]
})
const companionLevelPercent = computed(() => {
  const level = userStore.companionLevel
  if (level >= 5) return 100
  const prev = LEVEL_THRESHOLDS[level - 1]
  const next = LEVEL_THRESHOLDS[level]
  if (!next || next <= prev) return 100
  return Math.max(0, Math.min(100, Math.round(((userStore.companionExp - prev) / (next - prev)) * 100)))
})
const outingUsed = computed(() => userStore.companionExpedition.freeUsed + userStore.companionExpedition.paidUsed)
const nextOutingCost = computed(() => OUTING_COSTS[Math.min(OUTING_COSTS.length - 1, outingUsed.value)] || 0)
const canFeed = computed(() => userStore.companionMood.feeds < FEED_MAX && userStore.coins >= FEED_COST)
const canOuting = computed(() => {
  if (outingUsed.value >= OUTING_MAX) return false
  if (userStore.lastStudyDate !== todayKey()) return false
  if (userStore.companionMood.feeds < 1) return false
  return userStore.coins >= nextOutingCost.value
})
// 副文案直接说清为什么不能点，避免点了才弹 toast
const feedSubText = computed(() => {
  const feeds = userStore.companionMood.feeds
  if (feeds >= FEED_MAX) return `今日已喂完 · ${FEED_MAX}/${FEED_MAX}`
  if (userStore.coins < FEED_COST) return `金币不足 · 差 ${FEED_COST - userStore.coins}`
  if (userStore.companionMood.value >= 100) return '心情已满 · 仅得经验 +10'
  return `${FEED_COST} 金币 · 今日 ${feeds}/${FEED_MAX}`
})
const outingSubText = computed(() => {
  if (canOuting.value) return `${nextOutingCost.value === 0 ? '免费' : nextOutingCost.value + ' 金币'} · 今日 ${outingUsed.value}/${OUTING_MAX}`
  if (outingUsed.value >= OUTING_MAX) return '今日已用完'
  if (userStore.lastStudyDate !== todayKey()) return '先完成今日答题'
  if (userStore.companionMood.feeds < 1) return '先喂一次饼干'
  return `金币不足 · 差 ${nextOutingCost.value - userStore.coins}`
})
const passiveActive = computed(() => userStore.companionPassive.unlocked)
const coinBonusPercent = computed(() => Math.round(passiveBonus(userStore) * 100))
const outfitImage = (id) => `/static/companion/${id}.webp`
const characterImage = (image) => `/static/companion/${image}.webp`
const wornOutfitId = computed(() => userStore.companionOutfits.wearing || '')
const wornCharacterId = computed(() => userStore.companionOutfits.wearingCharacter || '')
const lookLayers = computed(() => userStore.companionOutfits.layers || {})
const lookActive = computed(() => lookHasLayers(lookLayers.value))
// 试穿：未购买条目先预览，不扣币；确认后才走事务购买
const previewItem = ref(null)
const previewLayers = computed(() => {
  const next = { ...lookLayers.value }
  if (previewItem.value) next[previewItem.value.slot] = previewItem.value.item.id
  return next
})
const wardrobeRows = WARDROBE_SLOTS.map((slot) => ({ slot, name: SLOT_NAMES[slot], items: itemsOfSlot(slot) }))
const layerOwned = (id) => userStore.companionOutfits.owned.includes(id)
const isWorn = (slot, id) => lookLayers.value[slot] === id
const pickLayer = (slot, item) => {
  if (isWorn(slot, item.id)) return
  if (!layerOwned(item.id)) {
    previewItem.value = { slot, item }
    return
  }
  previewItem.value = null
  userStore.wearPartnerLayer(slot, item.id)
  uni.showToast({ title: `已换上${item.name}`, icon: 'none' })
}
const confirmLayer = () => {
  const pending = previewItem.value
  if (!pending) return
  if (userStore.coins < pending.item.price) {
    poorToast(pending.item.price)
    return
  }
  const res = userStore.buyPartnerLayer(pending.slot, pending.item.id)
  if (res.ok) {
    previewItem.value = null
    uni.showToast({ title: `已换上${pending.item.name}`, icon: 'none' })
    return
  }
  if (res.reason === 'poor') poorToast(pending.item.price)
}
const wornOutfitName = computed(() => {
  if (previewItem.value) return `试穿 · ${previewItem.value.item.name}`
  if (lookActive.value) return '自由搭配'
  const group = OUTFIT_GROUPS.find((g) => g.outfitId === wornOutfitId.value)
  const character = COMPANION_CHARACTERS.find((c) => c.id === wornCharacterId.value)
  if (group && character) return `${group.name} · ${character.name}`
  if (group) return group.name
  return character ? character.name : ''
})
// 展示规则：装扮优先，无装扮回落角色，都没有用默认头像
const companionHeroSrc = computed(() => {
  if (wornOutfitId.value) return outfitImage(wornOutfitId.value)
  const character = COMPANION_CHARACTERS.find((c) => c.id === wornCharacterId.value)
  return character ? characterImage(character.image) : '/static/companion/guide-full.webp'
})
// 距下一级还差多少经验（满级不显示）
const companionExpLeft = computed(() => Math.max(0, companionNextExp.value - userStore.companionExp))
// 出游前 / 后的状态文案，全部读既有 companionExpedition 字段
const expeditionStatusText = computed(() => {
  if (outingUsed.value <= 0) return '今天还没出门 · 点我一下'
  const last = userStore.companionExpedition.last || {}
  if (last.id) return `今日已出游 ${outingUsed.value}/${OUTING_MAX} 次 · 最近带回 1 张卡`
  return `今日已出游 ${outingUsed.value}/${OUTING_MAX} 次`
})
// 点立绘：弹一下 + 冒一颗心，500ms 后复位
const heroPoked = ref(false)
let heroPokeTimer = null
const pokeHero = () => {
  heroPoked.value = true
  if (heroPokeTimer) clearTimeout(heroPokeTimer)
  heroPokeTimer = setTimeout(() => {
    heroPoked.value = false
    heroPokeTimer = null
  }, 600)
}
// 跨天结算只发生一次，打开弹层时把结果讲给用户
const decayNotice = ref('')
let pendingDecay = null
const captureSettle = (res) => {
  const result = (res && res.result) || {}
  if (result.decayed > 0) pendingDecay = { dayDiff: result.dayDiff || 1, decayed: result.decayed }
}
const lastOutingText = computed(() => {
  const last = userStore.companionExpedition.last
  if (!last) return ''
  const card = last.id ? getCardPool().find((c) => c.id === last.id) : null
  const name = card ? card.name : '知识卡'
  if (last.result === 'card') return `带回「${name}」`
  if (last.result === 'dup') return `重复卡「${name}」转 ${last.coins} 金币`
  if (last.result === 'souvenir') return `带回伴手礼：+${last.coins} 金币，心情 +${last.mood}`
  return `心情 +${last.mood}`
})

const openCompanion = () => {
  captureSettle(userStore.settleCompanion(todayKey(), hasComboMaster.value))
  if (pendingDecay) {
    decayNotice.value = `离开 ${pendingDecay.dayDiff} 天，心情 -${pendingDecay.decayed}（每天 -20，最多 5 天），今日次数已重置`
    pendingDecay = null
  }
  // 首次打开且未指定定向组：默认第一组，保证保底目标明确
  if (!userStore.companionExpedition.targetGroup) {
    userStore.setExpeditionTarget(targetGroups[0].key)
  }
  showCompanion.value = true
}

const closeCompanion = () => {
  showCompanion.value = false
  decayNotice.value = ''
  previewItem.value = null
}

const doFeed = () => {
  if (!canFeed.value) {
    if (userStore.companionMood.feeds >= FEED_MAX) uni.showToast({ title: `今日已喂完 ${FEED_MAX}/${FEED_MAX}`, icon: 'none' })
    else uni.showToast({ title: `金币不足 · 差 ${FEED_COST - userStore.coins}`, icon: 'none' })
    return
  }
  userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const beforeMood = userStore.companionMood.value
  const beforeLevel = userStore.companionLevel
  const res = userStore.feedCompanion(todayKey())
  const result = (res && res.result) || {}
  if (result.ok) {
    const gained = Math.max(0, userStore.companionMood.value - beforeMood)
    const parts = [gained > 0 ? `心情 +${gained}` : '心情已满', '经验 +10']
    if (userStore.companionLevel > beforeLevel) parts.push(`升到 Lv.${userStore.companionLevel}`)
    uni.showToast({ title: parts.join('，'), icon: 'none' })
  } else if (result.reason === 'duplicate') {
    uni.showToast({ title: '这一份已经被喂过', icon: 'none' })
  } else if (result.reason === 'poor') {
    uni.showToast({ title: `金币不足 · 差 ${FEED_COST - userStore.coins}`, icon: 'none' })
  } else {
    uni.showToast({ title: `今日已喂完 ${FEED_MAX}/${FEED_MAX}`, icon: 'none' })
  }
}

const doOuting = () => {
  if (!canOuting.value) {
    uni.showToast({ title: outingSubText.value, icon: 'none' })
    return
  }
  userStore.settleCompanion(todayKey(), hasComboMaster.value)
  const beforeLevel = userStore.companionLevel
  const res = userStore.companionOuting(todayKey())
  const result = (res && res.result) || {}
  if (!result.ok) {
    const map = {
      noStudy: '先完成今日答题',
      noFeed: '先喂一次饼干',
      rollback: '检测到日期回拨，今日免费次数按已用',
      poor: `金币不足 · 差 ${nextOutingCost.value - userStore.coins}`,
      duplicate: '这一次已经结算过',
      max: '今日次数已用完'
    }
    uni.showToast({ title: map[result.reason] || '暂时不能出游', icon: 'none' })
    return
  }
  let title = ''
  if (result.outfitUnlocked) {
    const outfit = OUTFIT_GROUPS.find((g) => g.outfitId === result.outfitUnlocked)
    title = `集齐 5 张，解锁${outfit ? outfit.name : '新装扮'}`
  } else if (result.outcome === 'card') {
    const progress = result.card ? groupProgress(userStore)[result.card.group] : null
    title = `${result.guaranteed ? '保底' : ''}带回「${result.card ? result.card.name : '知识卡'}」`
    if (progress) title += ` · 该组 ${Math.min(progress.owned, 5)}/5`
    title += ` · 经验 +${result.exp}`
  } else if (result.outcome === 'dup') {
    title = `重复卡转 ${result.coins} 金币 · 经验 +${result.exp}`
  } else if (result.outcome === 'souvenir') {
    title = `伴手礼：+${result.coins} 金币 · 心情 +${result.mood}`
  } else {
    title = `心情 +${result.mood}`
  }
  if (userStore.companionLevel > beforeLevel) title += ` · 升到 Lv.${userStore.companionLevel}`
  uni.showToast({ title, icon: 'none' })
}

const wearOutfit = (item) => {
  if (!item.owned) {
    uni.showToast({ title: '集齐 5 张不同卡解锁', icon: 'none' })
    return
  }
  userStore.wearCompanionOutfit(item.outfitId)
  uni.showToast({ title: `已换上${item.name}`, icon: 'none' })
}

// 伙伴角色：未拥有先直购，已拥有则切换佩戴；与装扮共用同一槽位
const pickCharacter = (item) => {
  if (item.owned) {
    if (item.wearing) return
    userStore.buyCompanionCharacter(item.id)
    uni.showToast({ title: `已换上${item.name}`, icon: 'none' })
    return
  }
  if (userStore.coins < item.price) {
    poorToast(item.price)
    return
  }
  const result = userStore.buyCompanionCharacter(item.id)
  if (result.ok && result.reason === 'buy') {
    uni.showToast({ title: `已解锁 ${item.name}`, icon: 'none' })
  }
  if (result.reason === 'poor') poorToast(item.price)
}

// 错题按「学科 + 册 + 课」分组：直接复用卡面归属判定，避免只按「第N课」把别的学科并进来
const wrongGroups = computed(() => {
  const wrongs = store.wrongQuestions || []
  const groups = []
  const used = new Set()
  getCardPool().forEach(card => {
    const questions = wrongs.filter(q => !used.has(q) && questionBelongsToCard(card, q))
    if (!questions.length) return
    questions.forEach(q => used.add(q))
    groups.push({
      key: `${card.subject}:${card.volume}:${card.chapter}`,
      chapter: buildChapterTag(card.chapter, card.subject),
      subject: card.subject,
      volume: card.volume,
      title: `${card.subjectName} · ${card.volumeName} · ${buildChapterTag(card.chapter, card.subject)}`,
      questions
    })
  })
  const rest = wrongs.filter(q => !used.has(q))
  if (rest.length) {
    groups.push({ key: 'other', chapter: '其他', subject: '', volume: '', title: '其他', questions: rest })
  }
  return groups
})

// 错因：实时算、不落盘；出口可手动切换，切换本身不写任何数据
const causeContext = computed(() => buildCauseContext(store))
const causeOverride = reactive({})
const EXIT_LABELS = { card: '回卡面', 'same-type': '同类型再练', review: '加入复习', 'lower-level': '降一档重做' }
const EXIT_CYCLE = ['card', 'same-type', 'review', 'lower-level']
const causeResult = (q) => {
  const base = getWrongCause(q, causeContext.value)
  const exit = causeOverride[q.id] || base.exit
  return { ...base, exit }
}
const causeText = (q) => {
  const r = causeResult(q)
  if (r.cause === 'insufficient') return '样本不足'
  return '可能：' + CAUSE_META[r.cause].label
}
const causeExitLabel = (q) => EXIT_LABELS[causeResult(q).exit] || '再练一次'
const cycleCauseExit = (q) => {
  const r = causeResult(q)
  const i = EXIT_CYCLE.indexOf(r.exit)
  causeOverride[q.id] = EXIT_CYCLE[(i + 1) % EXIT_CYCLE.length]
}
const lessonOf = (q) => {
  const st = store.questionStats[q.id]
  const key = (st && st.lesson) || parseQuestionLesson(q.id, q.tags, q.lesson)
  if (!key) return null
  const parts = key.split(':')
  if (parts.length < 3) return null
  return { subject: parts[0], volume: parts[1], chapter: Number(parts[2]) }
}
const runCauseExit = (q) => {
  const r = causeResult(q)
  const lesson = lessonOf(q)
  recordEvent('profile', 'cause-' + r.exit)
  if (r.exit === 'review' || !lesson) {
    if (!lesson && r.exit !== 'review') {
      uni.showToast({ title: '找不到所属课', icon: 'none' })
      return
    }
    const ok = store.pushReviewToday(q, store.getTodayStr())
    uni.showToast({ title: ok ? '已加入复习队列' : '加入失败', icon: ok ? 'success' : 'none' })
    return
  }
  // 图鉴按数字课号定位；答题页按章节标签（第N课/第N节）筛题，两者口径不同
  const atlasScope = 'subject=' + lesson.subject + '&volume=' + lesson.volume + '&chapter=' + lesson.chapter
  const gameScope = 'subject=' + lesson.subject + '&volume=' + lesson.volume + '&chapter=' + buildChapterTag(lesson.chapter, lesson.subject)
  if (r.exit === 'card') {
    uni.navigateTo({ url: '/packageQuiz/knowledge-atlas/knowledge-atlas?' + atlasScope })
    return
  }
  if (r.exit === 'same-type') {
    const type = q.type ? '&type=' + q.type : ''
    uni.navigateTo({ url: '/packageQuiz/game/game?mode=random&from=cause&' + gameScope + type + '&count=1' })
    return
  }
  if (r.exit === 'lower-level') {
    const d = Math.max(1, (Number(q.difficulty) || 2) - 1)
    uni.navigateTo({ url: '/packageQuiz/game/game?mode=random&from=cause&' + gameScope + '&difficulty=' + d + '&count=5' })
  }
}
const causeDistribution = computed(() => getCauseDistribution(store))

// 设置
const questionCount = ref(10)
const difficulty = ref(0)
const questionType = ref('')
const useAdaptive = ref(false)
// 折叠态：答题设置与高级设置默认收起，避免个人页首屏被长表单占满
const showQuizSettings = ref(false)
const showAdvanced = ref(false)

// 导入
const showImportPanel = ref(false)
const importText = ref('')

// 统计
const showStatsPanel = ref(false)

// ==================== 账号同步（账号由管理员发放） ====================
// #ifdef H5 || MP-WEIXIN
const syncState = ref({ loggedIn: false, user: null, lastSyncAt: null, pending: [], lastError: null })
let unsubscribeSync = null

const account = ref('')
const password = ref('')
const formError = ref('')
const submitting = ref(false)
const fixingDate = ref(false)

// 防误触：只有本机存档日期确实晚于真实今天时才提示与提供入口
const realTodayKey = computed(() => getLocalDateKey())
const futureStudyDate = computed(() => {
  const d = userStore.lastStudyDate
  return typeof d === 'string' && d > realTodayKey.value
})

// 本机备份概况与恢复
const backupInfo = ref(getBackupInfo())
const storageDamaged = ref(hasDamagedStorage())
const restoring = ref(false)

const backupTimeText = computed(() => {
  const at = backupInfo.value.at
  if (!at) return '时间未知'
  const d = new Date(at)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
})
const backupNote = computed(() => {
  if (backupInfo.value.restorable) {
    return '备份是首次登录覆盖本机前自动留下的。恢复只还原本机存档，不改账号绑定、不写云端；恢复前会先把当前存档另存一份回退点。'
  }
  if (backupInfo.value.reason === 'foreign') return '该备份属于其他账号，跨账号恢复没有意义，已不提供入口。'
  return '该备份无法确认归属账号，登录状态下不提供恢复入口。'
})

const refreshBackupState = () => {
  backupInfo.value = getBackupInfo()
  storageDamaged.value = hasDamagedStorage()
}

const lastSyncText = computed(() => {
  if (!syncState.value.lastSyncAt) return '尚未同步'
  const d = new Date(syncState.value.lastSyncAt)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
})

const showFormError = (message) => {
  formError.value = message
  uni.showToast({ title: message, icon: 'none', duration: 2500 })
}

// 云请求抛出的异常（多见于登录后首轮合并失败）按类型给出可读原因
const describeCloudError = (error) => {
  const msg = (error && error.message) || String(error || '')
  if (/network|fetch|Failed|timeout/i.test(msg)) return '网络异常，请检查网络后重试'
  if (/crypto|subtle|HTTPS|不支持/i.test(msg)) return '当前环境不支持登录，请用 HTTPS 打开'
  return msg || '操作失败，请稍后重试'
}

const onSubmit = async () => {
  if (submitting.value) return
  formError.value = ''
  const acc = account.value.trim()
  const pwd = String(password.value || '')
  if (!acc) {
    showFormError('请填写账号')
    return
  }
  if (!pwd) {
    showFormError('请填写密码')
    return
  }
  submitting.value = true
  let result
  try {
    result = await signIn(acc, pwd, {
      // 首绑云端有数据时先确认，取消回到未登录态
      confirmAdopt: ({ layers }) => new Promise((resolve) => {
        uni.showModal({
          title: '云端已有进度',
          content: `云端 ${layers.length} 层进度会覆盖本机对应数据，本机数据会自动备份。是否继续？`,
          confirmText: '继续覆盖',
          cancelText: '取消',
          success: (res) => resolve(!!res.confirm),
          fail: () => resolve(false)
        })
      })
    })
  } catch (e) {
    console.error('[Profile] 登录异常', e)
    const detail = describeCloudError(e)
    // 账号已登录、仅首轮同步失败时不能误报「登录失败」
    result = {
      success: false,
      error: getSyncState().loggedIn ? `已登录，但首次同步失败：${detail}` : detail
    }
  } finally {
    submitting.value = false
  }
  if (!result.success) {
    if (result.cancelled) {
      uni.showToast({ title: '已取消，本机数据未变更', icon: 'none' })
      return
    }
    showFormError(result.error || '登录失败')
    return
  }
  password.value = ''
  uni.showToast({ title: '登录成功', icon: 'success' })
}

const onFixStudyDate = async () => {
  if (fixingDate.value) return
  fixingDate.value = true
  try {
    // 定向覆盖：只改 lastStudyDate，绕过三方合并
    const r = await overwriteStudyDate(realTodayKey.value)
    if (!r.success) {
      uni.showToast({ title: r.error || '修正失败，已恢复原状', icon: 'none' })
      return
    }
    if (!r.changed) {
      uni.showToast({ title: '学习日期正常，无需修正', icon: 'none' })
      return
    }
    uni.showToast({ title: '学习日期已修正为今天', icon: 'none' })
  } catch (e) {
    console.error('[Profile] 修正学习日期失败', e)
    uni.showToast({ title: describeCloudError(e), icon: 'none' })
  } finally {
    fixingDate.value = false
  }
}

const onRestoreBackup = () => {
  if (restoring.value || !backupInfo.value.restorable) return
  uni.showModal({
    title: '从备份恢复',
    content: `将用 ${backupInfo.value.layers} 层备份覆盖本机当前存档。恢复前会先把当前存档另存为回退点；只恢复存档数据，不改账号绑定，也不会写云端。是否继续？`,
    confirmText: '继续恢复',
    cancelText: '取消',
    success: (res) => {
      if (!res.confirm) return
      restoring.value = true
      let r
      try {
        r = restoreFromBackup()
      } catch (e) {
        console.error('[Profile] 备份恢复异常', e)
        r = { success: false, error: describeCloudError(e) }
      }
      restoring.value = false
      refreshBackupState()
      if (!r.success) {
        uni.showToast({ title: r.error || '恢复失败', icon: 'none' })
        return
      }
      if (!syncState.value.loggedIn) {
        uni.showToast({ title: '已从备份恢复', icon: 'success' })
        return
      }
      // 云端是否同步由用户决定：默认不动云端
      uni.showModal({
        title: '已恢复',
        content: '本机存档已恢复。是否现在把恢复后的进度同步到云端？',
        confirmText: '立即同步',
        cancelText: '稍后',
        success: async (r2) => {
          if (!r2.confirm) {
            uni.showToast({ title: '已恢复，未同步云端', icon: 'none' })
            return
          }
          let sr
          try {
            sr = await syncNow()
          } catch (e) {
            sr = { success: false, error: describeCloudError(e) }
          }
          uni.showToast({ title: sr.success ? '已同步到云端' : (sr.error || '同步失败'), icon: 'none' })
        }
      })
    }
  })
}

const onSyncNow = async () => {
  let r
  try {
    r = await syncNow()
  } catch (e) {
    console.error('[Profile] 同步异常', e)
    r = { success: false, error: describeCloudError(e) }
  }
  uni.showToast({ title: r.success ? '同步完成' : (r.error || '同步失败'), icon: 'none' })
}

const onSignOut = () => {
  uni.showModal({
    title: '退出登录',
    content: '退出后将停止云端同步，本地数据仍可正常使用。确定退出吗？',
    success: async (res) => {
      if (res.confirm) await signOut()
    }
  })
}
// #endif

onMounted(() => {
  questionCount.value = store.questionCount || 10
  difficulty.value = store.difficulty || 0
  questionType.value = store.questionType || ''
  useAdaptive.value = store.useAdaptive || false
  // #ifdef H5 || MP-WEIXIN
  syncState.value = getSyncState()
  refreshBackupState()
  unsubscribeSync = onSyncStateChange((s) => { syncState.value = s })
  // #endif
})

onUnmounted(() => {
  // #ifdef H5 || MP-WEIXIN
  if (unsubscribeSync) unsubscribeSync()
  // #endif
  if (heroPokeTimer) clearTimeout(heroPokeTimer)
})

const expPercent = computed(() => {
  const needed = store.expNeededForNextLevel(store.user.level)
  if (!needed) return 100
  const base = store.expAtCurrentLevel(store.user.level)
  const current = store.user.exp - base
  return Math.min(Math.round((current / needed) * 100), 100)
})

// 等级身份：称号与头像框都只由 level 推导，满级后不再变化
const levelMaxed = computed(() => isMaxLevel(store.user.level))
const levelFrame = computed(() => getLevelFrame(store.user.level))
const levelFrameClass = computed(() => (levelFrame.value ? levelFrame.value.cls : ''))
const levelTitle = computed(() => resolveLevelTitle(store.user.level, userStore.activeLevelTitle))
const levelTitleState = computed(() => ({
  list: LEVEL_IDENTITY_TITLES.map((item) => ({
    ...item,
    unlocked: item.level <= store.user.level,
    equipped: !!levelTitle.value && levelTitle.value.id === item.id
  }))
}))
const pickLevelTitle = (item) => {
  if (!item) return
  if (!item.unlocked) {
    uni.showToast({ title: `Lv.${item.level} 解锁`, icon: 'none' })
    return
  }
  // 再点已佩戴项：回到自动取最高
  const same = !!levelTitle.value && levelTitle.value.id === item.id && userStore.activeLevelTitle === item.id
  userStore.setLevelTitle(same ? LEVEL_TITLE_AUTO : item.id)
  // 佩戴等级称号时清掉收藏称号，保证同时只展示一个
  if (!same && userStore.activeCardTitle) userStore.equipCardTitle('')
  uni.showToast({ title: same ? '已改为自动取最高' : `已佩戴「${item.name}」`, icon: 'none' })
}
const useCardTitleSlot = () => {
  // 切换到收藏称号时关闭等级称号展示
  if (userStore.activeLevelTitle !== LEVEL_TITLE_OFF) userStore.setLevelTitle(LEVEL_TITLE_OFF)
}

// ===== 典藏商店：只卖外观，按季分批上架 =====
const shopList = computed(() => getShopItems(userStore.ownedShopItems))
const ownedShopCount = computed(() => shopList.value.filter((item) => item.owned).length)
const shopSeason = SHOP_CURRENT_SEASON
const themeSkinClass = computed(() => THEME_CLASS[userStore.activeThemeSkin] || '')
const isShopActive = (item) => item.kind === 'theme' && userStore.activeThemeSkin === item.id
const shopBtnText = (item) => {
  if (!item.available) return '未上架'
  if (!item.owned) return store.user.coins < item.price ? '金币不足' : '购买'
  if (item.kind === 'theme') return userStore.activeThemeSkin === item.id ? '使用中' : '使用'
  return '已生效'
}
const onShopTap = (item) => {
  if (!item.available) {
    uni.showToast({ title: `第 ${item.season} 季上架`, icon: 'none' })
    return
  }
  if (item.owned) {
    if (item.kind === 'theme') userStore.setThemeSkin(item.id)
    return
  }
  const result = userStore.buyShopItem(item.id)
  if (result.ok) uni.showToast({ title: '已购买', icon: 'none' })
  else if (result.reason === 'poor') uni.showToast({ title: '金币不足', icon: 'none' })
}

// 展柜：买了才出现，自动陈列最近点亮的 5 课
const displayCaseItems = computed(() => {
  if (!userStore.hasShopItem('case-a') && !userStore.hasShopItem('case-b')) return []
  const rows = Object.entries(store.levelProgress || {})
    .filter(([, item]) => item && item.completedAt)
    .sort((a, b) => (b[1].completedAt || 0) - (a[1].completedAt || 0))
    .slice(0, 5)
  return rows.map(([levelId, item]) => {
    const parsed = parseLevelId(levelId) || {}
    const chapter = parsed.chapterNum || parsed.chapter || ''
    return {
      key: levelId,
      label: `${getSubjectLabel(parsed.subjectId || 'history')} · 第 ${chapter} 课`,
      stars: item.stars || 0
    }
  })
})

// 最近7天答题统计
const last7Days = computed(() => {
  const days = []
  const today = new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split('T')[0]
    const count = store.answerHistory.filter(h => {
      const hDate = new Date(h.timestamp).toISOString().split('T')[0]
      return hDate === dateStr
    }).length
    days.push({
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      count,
      percent: Math.min(100, count * 10)
    })
  }
  return days
})

const typeLabel = (type) => typeNames[type] || type

const saveSettings = () => {
  settingsStore.updateSettings({
    questionCount: questionCount.value,
    difficulty: difficulty.value,
    questionType: questionType.value,
    useAdaptive: useAdaptive.value
  })
}

const showWrongQuestions = () => { showWrongList.value = true }

const formatAnswer = (question) => {
  if (question.type === 'choice') {
    const labels = ['A', 'B', 'C', 'D', 'E', 'F']
    if (question.answer >= labels.length) {
      return String(question.answer)
    }
    return `${labels[question.answer]}. ${question.options[question.answer] || ''}`
  } else if (question.type === 'fill') {
    return Array.isArray(question.answer) ? question.answer.join(' / ') : String(question.answer)
  } else if (question.type === 'judge') {
    return question.answer ? '正确' : '错误'
  }
  return '-'
}

const removeWrongQuestion = (questionId) => {
  // 与「已掌握」同一套落盘口径：记入已掌握名单，避免云端旧数据把该题合并回来
  store.markQuestionMastered(questionId)
}

// 标记已掌握：移出错题本并持久化，之后答错同一题会自动退出已掌握名单
const markMastered = (question) => {
  if (!question || !question.id) return
  store.markQuestionMastered(question.id)
  uni.showToast({ title: '已移出错题本', icon: 'success', duration: 1200 })
}

const clearWrongQuestions = () => {
  if (store.wrongQuestions.length === 0) return
  uni.showModal({
    title: '确认清除',
    content: '确定要清除全部错题记录吗？',
    success: (res) => {
      if (res.confirm) {
        store.clearWrongQuestions()
      }
    }
  })
}

const startWrongPractice = (group) => {
  if (store.wrongQuestions.length === 0) return
  showWrongList.value = false
  store.resetGame()
  const chapterTag = group && group.chapter ? group.chapter : ''
  const params = ['mode=wrong']
  if (chapterTag) params.push('chapter=' + encodeURIComponent(chapterTag))
  // 带上学科与册，重练只取本课同学科的题，避免同课号跨学科串题
  if (group && group.subject) params.push('subject=' + group.subject)
  if (group && group.volume) params.push('volume=' + group.volume)
  uni.navigateTo({ url: '/packageQuiz/game/game?' + params.join('&') })
}

// 错题重练卷：足够 8 题才进卷，否则给「去练题」的去处，不硬凑别的题
const startRetryPaper = () => {
  if (retryPoolSize.value < RETRY_MIN_SIZE) {
    uni.showModal({
      title: '错题还不够组一卷',
      content: `再攒 ${RETRY_MIN_SIZE - retryPoolSize.value} 题就能组卷，先去练几题吧`,
      confirmText: '去练题',
      cancelText: '知道了',
      success: (res) => {
        if (!res.confirm) return
        showWrongList.value = false
        uni.navigateTo({ url: '/packageQuiz/adventure-map/adventure-map' })
      }
    })
    return
  }
  showWrongList.value = false
  uni.navigateTo({ url: '/packageQuiz/game/game?mode=retry' })
}

// ==================== 数据管理 ====================

const exportData = () => {
  const result = dataManager.exportToFile()
  if (result.success) {
    uni.showModal({
      title: '备份成功',
      content: `文件已保存：${result.fileName || result.filePath}\n请妥善保管备份文件，可用于数据恢复或换机迁移。`,
      showCancel: false
    })
  } else {
    uni.showToast({ title: '导出失败：' + result.error, icon: 'none' })
  }
}

const showImportDialog = () => {
  importText.value = ''
  showImportPanel.value = true
}

const doImport = (merge) => {
  if (!importText.value.trim()) {
    uni.showToast({ title: '请输入备份数据', icon: 'none' })
    return
  }
  try {
    const data = JSON.parse(importText.value.trim())
    uni.showModal({
      title: merge ? '确认合并导入' : '确认覆盖导入',
      content: merge ? '合并模式：保留本地数据，导入数据补充' : '覆盖模式：将完全替换当前所有数据',
      success: (res) => {
        if (res.confirm) {
          const result = dataManager.importFromData(data, { merge })
          if (result.success) {
            // 重新加载所有 store
            store.loadFromStorage()
            userStore.loadFromStorage()
            uni.showToast({ title: '导入成功，请重启应用', icon: 'success' })
            showImportPanel.value = false
          } else {
            uni.showToast({ title: '导入失败：' + result.error, icon: 'none' })
          }
        }
      }
    })
  } catch (e) {
    uni.showToast({ title: '数据格式错误', icon: 'none' })
  }
}

const showDataStats = () => {
  metricsSnapshot.value = getMetricsSummary(store)
  recordEvent('profile', 'stats')
  showStatsPanel.value = true
}
// 验证指标：打开统计时取一次快照（计时数据不参与响应式，避免每秒重算）
const metricsSnapshot = ref(getMetricsSummary(store))
const metricsCards = computed(() => {
  const s = metricsSnapshot.value
  const minReturn = METRICS_RULES.minSample
  const minRepeat = METRICS_RULES.minRepeatSample
  return [
    {
      label: '次日回访率',
      value: s.nextDayRate === null ? '—' : s.nextDayRate + '%',
      hint: s.visitDays >= minReturn ? s.visitDays + ' 个访问日' : '样本少 · 需满 ' + minReturn + ' 个访问日'
    },
    {
      label: '今日前台时长',
      value: formatSec(s.activeToday),
      hint: '累计 ' + formatSec(s.activeTotal)
    },
    {
      label: '错题重犯率',
      value: s.repeatRate === null ? '—' : s.repeatRate + '%',
      hint: s.wrongTotal >= minRepeat ? s.repeatTotal + '/' + s.wrongTotal + ' 道错过 2 次以上' : '样本少 · 错题 ' + s.wrongTotal + ' 题，需满 ' + minRepeat + ' 题'
    }
  ]
})
const copyMetrics = () => {
  recordEvent('profile', 'metrics')
  const data = JSON.stringify(buildMetricsExport(store), null, 2)
  if (typeof uni.setClipboardData !== 'function') {
    uni.showToast({ title: '当前端不支持剪贴板', icon: 'none' })
    return
  }
  uni.setClipboardData({
    data,
    success: () => uni.showToast({ title: '指标 JSON 已复制', icon: 'none' }),
    fail: () => uni.showToast({ title: '复制失败', icon: 'none' })
  })
}

// 周报快照：生成 → 复制剪贴板 → 本地留最近一份；不上传、不下载文件
const snapshotMeta = ref(readLastSnapshotMeta())
const snapshotBusy = ref(false)
const snapshotTimeText = computed(() => {
  if (!snapshotMeta.value) return ''
  const d = new Date(snapshotMeta.value.at)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
})
const snapshotSizeText = computed(() => {
  const m = snapshotMeta.value
  if (!m) return ''
  const bytes = m.gzipBytes === null || m.gzipBytes === undefined ? m.bytes : m.gzipBytes
  return (bytes / 1024).toFixed(1) + ' KB'
})
const generateSnapshot = async () => {
  if (snapshotBusy.value) return
  snapshotBusy.value = true
  recordEvent('profile', 'snapshot')
  try {
    const result = await generateWeeklySnapshot({
      store,
      userStore,
      appVersion,
      theme: userStore.themeMode
    })
    snapshotMeta.value = readLastSnapshotMeta()
    const bytes = result.gzipBytes === null || result.gzipBytes === undefined ? result.bytes : result.gzipBytes
    const sizeText = (bytes / 1024).toFixed(1) + ' KB'
    if (typeof uni.setClipboardData !== 'function') {
      uni.showToast({ title: '已留本地快照 · ' + sizeText, icon: 'none' })
      return
    }
    uni.setClipboardData({
      data: result.json,
      success: () => uni.showToast({ title: '快照已复制 · ' + sizeText, icon: 'none' }),
      fail: () => uni.showToast({ title: '复制失败 · 已留本地', icon: 'none' })
    })
  } catch (e) {
    uni.showToast({ title: '快照生成失败', icon: 'none' })
  } finally {
    snapshotBusy.value = false
  }
}
</script>

<style lang="scss" scoped>
.profile { min-height: 100vh; background: $c-page; padding-bottom: $spr-64; }

.user-card {
  background: $c-brand;
  padding: $spr-64 $spr-40; text-align: center; color: $c-white;
}
.avatar-section { display: flex; justify-content: center; margin-bottom: $spr-32; }
.avatar {
  position: relative;
  width: 160rpx;
  height: 160rpx;
  box-sizing: border-box;
  border: 4rpx solid rgba(255, 255, 255, 0.5);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  overflow: hidden;
}
/* 等级头像框：8 档纯 CSS 外环，不引入图片；未到 Lv4 时不加档位 class */
.avatar-frame {
  display: inline-flex;
  padding: 6rpx;
  border: 4rpx solid transparent;
  border-radius: 50%;
  box-sizing: border-box;
}
.avatar-frame.frame-bronze { border-color: #c68642; }
.avatar-frame.frame-silver { border-color: #c9d3e0; }
.avatar-frame.frame-star { border-color: #8fa6ff; box-shadow: 0 0 10rpx rgba(143, 166, 255, 0.55); }
.avatar-frame.frame-gold { border-color: #f2c14e; box-shadow: 0 0 12rpx rgba(242, 193, 78, 0.55); }
.avatar-frame.frame-scroll { border-color: #b98b5e; border-style: double; border-width: 6rpx; }
.avatar-frame.frame-glow { border-color: #6fd9c8; box-shadow: 0 0 14rpx rgba(111, 217, 200, 0.6); }
.avatar-frame.frame-orbit { border-color: #9b7bff; box-shadow: 0 0 16rpx rgba(155, 123, 255, 0.65); }
.avatar-frame.frame-crown { border-color: #ffcf5c; box-shadow: 0 0 18rpx rgba(255, 207, 92, 0.8); }
.avatar-head {
  position: absolute;
  top: 30rpx;
  left: 50%;
  width: 56rpx;
  height: 56rpx;
  margin-left: -28rpx;
  border-radius: 50%;
  background: $c-surface;
}
.avatar-body {
  position: absolute;
  bottom: 20rpx;
  left: 50%;
  width: 100rpx;
  height: 54rpx;
  margin-left: -50rpx;
  border-radius: 54rpx 54rpx 10rpx 10rpx;
  background: $c-surface;
}
.user-name { font-size: $fsr-48; font-weight: bold; display: block; margin-bottom: $spr-16; }
.user-level { font-size: $fsr-32; color: $c-white; display: block; margin-bottom: $spr-40; }
.user-badge { font-size: $fsr-24; color: $c-white; display: block; margin-top: -$spr-24; margin-bottom: $spr-32; }
.exp-section { max-width: 300rpx; margin: 0 auto; }
.exp-bar { height: 20rpx; background: rgba(255,255,255,0.3); border-radius: $rr-pill; overflow: hidden; margin-bottom: $spr-16; }
.exp-fill { height: 100%; background: $grad-brand; border-radius: $rr-pill; transition: width $motion-slow ease; }
.exp-text { font-size: $fsr-28; color: $c-white; }

.title-card {
  background: $c-surface; margin: $spr-40; padding: $spr-32;
  border-radius: $rr-card; box-shadow: $shadow-card;
}
.title-head { display: flex; align-items: center; justify-content: space-between; }
.title-switch { font-size: 24rpx; color: $c-ink-3; }
.title-main { display: flex; align-items: center; justify-content: space-between; }
.title-name-row { display: flex; align-items: center; gap: 8rpx; min-width: 0; }
.title-flag {
  font-size: 24rpx; color: $c-gold-ink; background: $c-gold-soft;
  border-radius: 8rpx; padding: 2rpx 10rpx; flex: none;
}
.title-name { font-size: $fsr-40; font-weight: bold; color: $c-brand; }
.title-meta { display: flex; flex-direction: column; align-items: flex-end; gap: $spr-8; }
.title-book { font-size: $fsr-28; color: $c-ink-3; }
.title-stars { font-size: $fsr-24; color: $c-ink-3; }

/* 称号半屏：30 枚两列，内部滚动 */
.title-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.45); z-index: 1000;
  display: flex; align-items: flex-end;
}
.title-sheet {
  width: 100%; max-height: 70vh; background: $c-surface;
  border-radius: $rr-32 $rr-32 0 0; display: flex; flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
}
.title-sheet-head { display: flex; align-items: center; padding: $spr-24 $spr-32 8rpx; }
.title-sheet-title { flex: 1; font-size: $fsr-32; font-weight: bold; color: $c-gray-900; }
.title-sheet-meta { font-size: $fsr-24; color: $c-ink-3; margin-right: $spr-16; }
.title-sheet-close {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px; font-size: $fsr-32; color: $c-gray-400;
}
.title-sheet-tip { padding: 0 $spr-32 $spr-16; font-size: 24rpx; line-height: 1.5; color: $c-ink-3; }
.title-sheet-scroll {
  flex: 1 1 auto; min-height: 0; height: 52vh;
  overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;
  padding: 0 $spr-24 $spr-24; box-sizing: border-box;
}
.ts-group { margin-bottom: $spr-16; }
.ts-group-title { display: block; font-size: 24rpx; font-weight: 600; color: $c-ink; margin: 8rpx 8rpx 10rpx; }
.ts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; }
.ts-item {
  min-height: 44px; box-sizing: border-box; padding: 10rpx 16rpx;
  border: 1rpx solid $c-gray-200; border-radius: $rr-16; background: $c-surface-2;
  display: flex; flex-direction: column; justify-content: center;
}
.ts-item.on { border-color: var(--ts-accent); background: var(--ts-tint); }
.ts-item.equipped { box-shadow: inset 0 0 0 2rpx var(--ts-accent); }
.ts-name { font-size: 24rpx; font-weight: 600; color: $c-ink; line-height: 1.3; }
.ts-item:not(.on) .ts-name { color: $c-gray-400; }
.ts-state { font-size: 24rpx; color: $c-ink-3; margin-top: 4rpx; }
.ts-item.on .ts-state { color: var(--ts-accent); }

/* 资源卡：一行摘要，大数字 + 小单位 */
.resources-card {
  display: flex; align-items: center; justify-content: space-between;
  background: $c-surface; margin: $spr-40; padding: $spr-24 $spr-32;
  border-radius: $rr-card; box-shadow: $shadow-card;
}
.resource-item { display: flex; align-items: baseline; gap: 6rpx; }
.resource-icon { font-size: 28rpx; display: inline-block; width: 32rpx; height: 32rpx; line-height: 32rpx; color: $c-gold-ink; align-self: center; }
.resource-icon-star { color: $c-warning; }
.resource-value {
  font-size: $fsr-40; font-weight: bold; color: $c-ink;
  font-variant-numeric: tabular-nums; line-height: 1.1;
}
.resource-label { font-size: 24rpx; color: $c-ink-3; }
.resource-divider { width: 1rpx; height: 32rpx; background: $c-line; }

/* 金币商店：个人页入口卡 */
.shop-entry {
  display: flex; align-items: center;
  background: $c-surface; margin: $spr-40; padding: $spr-32;
  border-radius: $rr-card; box-shadow: $shadow-card;
}
.shop-entry-icon { font-size: $fsr-48; margin-right: $spr-24; }
.shop-entry-info { flex: 1; min-width: 0; }
.shop-entry-title { margin-bottom: $spr-8; }
.shop-entry-sub { display: block; font-size: 24rpx; color: $c-gray-500; line-height: 1.45; }
.shop-entry-coins { flex: none; margin-left: $spr-16; font-size: $fsr-24; color: $c-warning-text; }
.shop-entry-arrow { flex: none; margin-left: $spr-16; font-size: $fsr-32; color: $c-gray-400; }

/* 金币商店：独立展示层 */
.shop-layer-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5); z-index: 1000;
  display: flex; align-items: flex-end;
}
.shop-layer {
  width: 100%; max-height: 92vh; background: $c-surface;
  border-radius: $rr-32 $rr-32 0 0; display: flex; flex-direction: column;
}
.shop-layer-head {
  display: flex; align-items: center;
  padding: $spr-24 $spr-32; border-bottom: 1rpx solid $c-gray-100;
}
.shop-layer-title { flex: 1; font-size: $fsr-32; font-weight: bold; color: $c-gray-900; }
.shop-layer-coins { font-size: $fsr-24; color: $c-warning-text; margin-right: $spr-16; }
.shop-layer-close {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: $fsr-32; color: $c-gray-400;
}
.shop-layer-scroll { flex: 1; height: 78vh; padding: $spr-8 $spr-24 $spr-32; box-sizing: border-box; }

.shop-group { padding: 4rpx 0 8rpx; }
.shop-group-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8rpx; }
.shop-group-title { font-size: 26rpx; font-weight: bold; color: $c-ink; }
.shop-group-meta { font-size: 24rpx; color: $c-ink-3; }

/* 商品行：图标 + 名称副题 + 价格 + 按钮，横向排布 */
.shop-list { display: flex; flex-direction: column; gap: $spr-8; }
.shop-row {
  display: flex; align-items: center; gap: $spr-16;
  min-height: 80rpx; padding: 6rpx $spr-16; box-sizing: border-box;
  background: $c-surface-2; border-radius: $rr-16;
}
.shop-row-thumb {
  width: 56rpx; height: 56rpx; flex: none;
  display: flex; align-items: center; justify-content: center;
}
.shop-row-emoji { font-size: 32rpx; line-height: 1; }
.shop-row-img { width: 56rpx; height: 56rpx; }
.shop-row-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2rpx; }
.shop-row-name { font-size: 26rpx; font-weight: bold; color: $c-ink; line-height: 1.25; }
.shop-row-sub {
  font-size: 24rpx; color: $c-ink-3; line-height: 1.25;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.shop-row-price { display: flex; align-items: baseline; gap: 2rpx; flex: none; }
.shop-row-price-num {
  font-size: 28rpx; font-weight: bold; color: $c-gold-ink;
  font-variant-numeric: tabular-nums; line-height: 1.2;
}
.shop-row-price-unit { font-size: 24rpx; color: $c-gold-ink; line-height: 1.2; }
/* 金币不足：价格仍可读，只降到次级灰，与禁用态按钮区分 */
.shop-row-price.poor .shop-row-price-num,
.shop-row-price.poor .shop-row-price-unit { color: $c-gray-500; }
.shop-row-owned { flex: none; font-size: 24rpx; color: $c-ink-3; }

.shop-btn {
  display: inline-flex; align-items: center; justify-content: center;
  min-height: 44px; min-width: 108rpx; padding: 0 16rpx; border-radius: $rr-pill;
  background: $c-gold-soft; flex: none; box-sizing: border-box;
}
.shop-btn.active { background: $c-gray-100; }
.shop-btn.disabled { background: $c-gray-200; }
/* 价格已独立成列，按钮只承担状态字 */
.shop-btn-state { font-size: 24rpx; font-weight: bold; color: $c-warning-text; line-height: 1.2; }
.shop-btn-state.poor { color: var(--c-ink-3); font-weight: normal; }
.shop-btn.active .shop-btn-state { color: $c-brand; }

/* 学习伙伴：入口卡 */
.companion-card {
  display: flex; align-items: center;
  background: $c-surface; margin: $spr-40; padding: $spr-32;
  border-radius: $rr-card; box-shadow: $shadow-card;
}
.companion-entry-avatar {
  width: 44px; height: 64px; border-radius: 10px;
  margin-right: $spr-24; background: $c-brand-soft; overflow: hidden;
  animation: companion-entry-breathe 3.2s ease-in-out infinite;
}
@keyframes companion-entry-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}
.companion-entry-info { flex: 1; min-width: 0; }
.companion-entry-title { margin-bottom: $spr-8; }
.companion-entry-status { font-size: $fsr-24; color: $c-gray-500; display: block; margin-bottom: $spr-16; }
.companion-entry-bar { height: 12rpx; background: $c-gray-100; border-radius: $rr-pill; overflow: hidden; }
.companion-entry-fill { height: 100%; background: $grad-brand; border-radius: $rr-pill; transition: width $motion-base; }
.companion-entry-arrow { font-size: $fsr-24; color: $c-gray-400; margin-left: $spr-24; }

/* 学习伙伴：弹层 */
.companion-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5); z-index: 1000;
  display: flex; align-items: flex-end;
}
.companion-panel {
  width: 100%; background: $c-surface;
  border-radius: $rr-32 $rr-32 0 0;
  max-height: 88vh; display: flex; flex-direction: column;
}
.companion-head {
  display: flex; align-items: center;
  padding: $spr-32; border-bottom: 1rpx solid $c-gray-100;
}
.companion-head-avatar {
  width: 80rpx; height: 80rpx; border-radius: $rr-24;
  margin-right: $spr-24; background: $c-brand-soft;
}
.companion-head-info { flex: 1; min-width: 0; }
.companion-name { font-size: $fsr-32; font-weight: bold; color: $c-gray-900; display: block; }
.companion-sub { font-size: $fsr-24; color: $c-gray-500; display: block; margin-top: 4rpx; }
.companion-sub2 { font-size: $fsr-24; color: $c-warning-text; display: block; margin-top: 4rpx; }
.companion-mood-face {
  width: 76rpx; height: 76rpx; margin-right: $spr-8;
  border-radius: 50%; background: $c-brand-soft;
  box-shadow: inset 0 0 0 2rpx rgba(35, 34, 31, 0.08);
  animation: companion-face-fade 200ms ease-out;
}
.companion-close {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: $fsr-32; color: $c-gray-400;
}
.companion-scroll { flex: 1; height: 68vh; padding: $spr-24 $spr-32 $spr-64; box-sizing: border-box; }

.companion-notice {
  display: flex; align-items: flex-start; justify-content: space-between;
  background: $c-brand-soft; border-radius: $rr-24; padding: $spr-16 $spr-24;
  margin-bottom: $spr-24;
}
.companion-notice-text { flex: 1; font-size: 24rpx; color: $c-brand; line-height: 1.5; }
.companion-notice-close {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: 24rpx; color: $c-gray-400;
}
.companion-hero-wrap {
  position: relative; margin-bottom: $spr-24;
  padding-top: 100%; border-radius: $rr-24; overflow: hidden;
  background: radial-gradient(130% 95% at 50% 12%, var(--c-paper-0) 0%, var(--c-paper-2) 55%, var(--c-paper-3) 100%);
  box-shadow: inset 0 0 0 2rpx rgba(35, 34, 31, 0.08);
}
.companion-hero { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; animation: companion-face-fade 220ms ease-out; }
.companion-hero.is-poked { animation: companion-hero-poke 500ms ease-out; }
/* 出游过：立绘轻轻来回摆，表示刚跑完一趟 */
.companion-hero-wrap.is-away .companion-hero:not(.is-poked) {
  animation: companion-face-fade 220ms ease-out, companion-hero-away 4.2s ease-in-out infinite;
}
.companion-hero-heart {
  position: absolute; left: 50%; top: 42%;
  transform: translate(-50%, 0);
  font-size: 28rpx; color: var(--c-red);
  pointer-events: none;
  animation: companion-hero-heart 600ms ease-out forwards;
}
.companion-hero-status {
  position: absolute; left: $spr-16; bottom: $spr-16;
  background: rgba(0, 0, 0, 0.55); color: $c-white;
  font-size: 24rpx; padding: 6rpx $spr-16; border-radius: $rr-pill;
}
@keyframes companion-hero-poke {
  0%, 100% { transform: translateY(0) scale(1); }
  40% { transform: translateY(-2%) scale(1.05); }
  70% { transform: translateY(0) scale(0.99); }
}
@keyframes companion-hero-away {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  50% { transform: rotate(-1.5deg) translateY(-1%); }
}
@keyframes companion-hero-heart {
  0% { opacity: 0; transform: translate(-50%, 6rpx) scale(0.7); }
  35% { opacity: 1; transform: translate(-50%, -10rpx) scale(1.1); }
  100% { opacity: 0; transform: translate(-50%, -40rpx) scale(1); }
}
.companion-exp-hint {
  display: block; margin-top: $spr-8;
  font-size: 24rpx; color: $c-gray-500;
}
@keyframes companion-face-fade {
  0% { opacity: 0; }
  100% { opacity: 1; }
}
.companion-hero-tag {
  position: absolute; right: $spr-16; bottom: $spr-16;
  background: rgba(0, 0, 0, 0.55); color: $c-white;
  font-size: 24rpx; padding: 6rpx $spr-16; border-radius: $rr-pill;
}
.companion-bars { display: flex; flex-direction: column; gap: $spr-16; margin-bottom: $spr-16; }
.companion-warning {
  background: $c-warning-bg; border-radius: $rr-16; padding: $spr-16 $spr-24;
  margin-bottom: $spr-24;
}
.companion-warning text { font-size: 24rpx; color: $c-warning-text; line-height: 1.5; }
.companion-bar-row { display: flex; align-items: center; gap: $spr-16; }
.companion-bar-icon { width: 32rpx; height: 32rpx; }
.companion-bar-label { font-size: $fsr-24; color: $c-gray-500; width: 56rpx; }
.companion-bar { flex: 1; height: 16rpx; background: $c-gray-100; border-radius: $rr-pill; overflow: hidden; }
.companion-bar-fill { height: 100%; border-radius: $rr-pill; transition: width $motion-base; }
.companion-bar-fill.mood { background: $grad-brand; }
.companion-bar-fill.exp { background: $c-brand; }
.companion-bar-value { font-size: $fsr-24; color: $c-gray-500; width: 120rpx; text-align: right; }

.companion-actions-wrap {
  position: relative; overflow: hidden; border-radius: $rr-24;
  background: $c-gray-50;
}
.companion-actions-bg {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  width: 100%; height: 100%; opacity: 0.16;
}
.companion-actions { position: relative; display: flex; gap: $spr-24; padding: $spr-16; }
.companion-action {
  flex: 1; background: $c-brand-soft; border-radius: $rr-24;
  padding: $spr-24; display: flex; flex-direction: column; align-items: center;
}
.companion-action.disabled { opacity: 0.5; }
.companion-action-icon { width: 56rpx; height: 56rpx; margin-bottom: $spr-8; }
.companion-action-title { font-size: $fsr-28; font-weight: bold; color: $c-brand; }
.companion-action-sub { font-size: 24rpx; color: $c-gray-500; margin-top: 4rpx; }
.companion-tip { margin-top: $spr-16; }
.companion-tip text { font-size: 24rpx; color: $c-gray-400; line-height: 1.5; }

.companion-target { display: flex; align-items: center; gap: 12rpx; margin-top: $spr-16; padding: $spr-16; background: $c-gray-50; border-radius: $spr-16; }
.companion-target-label { font-size: 24rpx; color: $c-gray-500; }
.companion-target-picker { flex: 1; }
.companion-target-value { font-size: 24rpx; color: $c-gray-900; font-weight: bold; }
.companion-target-pity { font-size: 24rpx; color: $c-warning-text; }

.companion-section { margin-top: $spr-40; }
.companion-section-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: $spr-16; }
.companion-section-label { display: flex; align-items: center; gap: $spr-8; }
.companion-section-icon { width: 36rpx; height: 36rpx; }
.companion-section-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; }
.companion-section-sub { font-size: 24rpx; color: $c-gray-400; }
.companion-groups { display: flex; flex-direction: column; gap: $spr-16; }
.companion-group { display: flex; align-items: center; gap: $spr-16; }
.companion-group-name { font-size: $fsr-24; color: $c-gray-600; width: 140rpx; }
.companion-group-bar { flex: 1; height: 12rpx; background: $c-gray-100; border-radius: $rr-pill; overflow: hidden; }
.companion-group-fill { height: 100%; background: $c-brand; border-radius: $rr-pill; }
.companion-group-count { font-size: 24rpx; color: $c-gray-500; width: 48rpx; text-align: right; }
.companion-group-state { font-size: 24rpx; color: $c-gray-400; width: 72rpx; text-align: right; }

.companion-outfits { display: grid; grid-template-columns: repeat(4, 1fr); gap: $spr-16; }
.companion-outfit {
  position: relative; background: $c-gray-50; border-radius: $rr-24; padding: $spr-16;
  display: flex; flex-direction: column; align-items: center; text-align: center;
  border: 2rpx solid transparent;
}
.companion-outfit-lock {
  position: absolute; top: 50%; left: 50%; width: 40rpx; height: 40rpx;
  transform: translate(-50%, -120%);
}
.companion-outfit.locked { opacity: 0.45; }
.companion-outfit.active { border-color: $c-brand; background: $c-brand-soft; }
.companion-outfit-thumb {
  width: 100%; height: 148rpx; overflow: hidden;
  border-radius: $rr-16;
  background: radial-gradient(140% 90% at 50% 0%, var(--c-paper-0) 0%, var(--c-paper-2) 70%, var(--c-paper-3) 100%);
  box-shadow: inset 0 0 0 1rpx rgba(35, 34, 31, 0.10);
}
.companion-outfit-img { width: 100%; display: block; }
.companion-outfit-name { font-size: 24rpx; color: $c-gray-900; margin-top: $spr-8; }
.companion-outfit-state { font-size: 24rpx; color: $c-gray-500; margin-top: 4rpx; }

/* 自由搭配：横向 chips + 44×64 小预览 */
.partner-mini { display: flex; align-items: center; gap: 8rpx; }
.partner-mini-label { font-size: 20rpx; color: $c-gray-400; }
.partner-buybar {
  display: flex; align-items: center; gap: 12rpx;
  background: $c-brand-soft; border-radius: $rr-16;
  padding: 12rpx 16rpx; margin-bottom: 12rpx;
}
.partner-buybar-text { flex: 1; font-size: 22rpx; color: $c-brand; }
.partner-buybar-btn {
  background: $c-brand; color: $c-white; font-size: 22rpx;
  padding: 8rpx 20rpx; border-radius: $rr-pill;
}
.partner-buybar-cancel { font-size: 22rpx; color: $c-gray-400; padding: 8rpx; }
.partner-slot { margin-top: 16rpx; }
.partner-slot-name { display: block; font-size: 22rpx; color: $c-gray-500; margin-bottom: 8rpx; }
.partner-slot-scroll { width: 100%; white-space: nowrap; }
.partner-chips { display: inline-flex; gap: 12rpx; padding-bottom: 4rpx; }
.partner-chip {
  width: 56px; flex: none; display: flex; flex-direction: column; align-items: center;
  border: 2rpx solid transparent; border-radius: $rr-16; padding: 8rpx 4rpx;
  background: $c-gray-50;
}
.partner-chip.active { border-color: $c-brand; background: $c-brand-soft; }
.partner-chip-thumb {
  position: relative; width: 40px; height: 40px; overflow: hidden;
  border-radius: 8px; background: $c-surface;
}
.partner-thumb-img { position: absolute; display: block; max-width: none; }
.partner-swatch { width: 100%; height: 100%; border-radius: 8px; }
.partner-chip-name { font-size: 20rpx; color: $c-gray-900; margin-top: 4rpx; }
.partner-chip-state { font-size: 18rpx; color: $c-gray-400; }
.companion-passive { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.companion-last { margin-top: $spr-32; background: $c-gray-50; border-radius: $rr-24; padding: $spr-24; }
.companion-last-title { font-size: $fsr-24; color: $c-gray-500; display: block; margin-bottom: 4rpx; }
.companion-last-text { font-size: $fsr-28; color: $c-gray-900; }

.settings-card {
  background: $c-surface; margin: $spr-40; padding: $spr-32;
  border-radius: $rr-card; box-shadow: $shadow-card;
}
.card-title { font-size: $fsr-32; font-weight: bold; color: $c-ink; margin-bottom: $spr-24; display: block; }
/* 外观三档：分段控件 */
.theme-seg {
  display: flex; gap: $sp-8; background: $c-surface-2; border-radius: $r-12; padding: 4px;
}
.theme-seg-item {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 8px 4px; border-radius: $r-8; background: transparent;
  border: 1px solid transparent;
}
.theme-seg-item.on {
  background: $c-surface; border-color: $c-brand;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
.theme-seg-icon { font-size: 18px; line-height: 1.2; }
.theme-seg-text { font-size: $fs-12; color: $c-ink-2; }
.theme-seg-item.on .theme-seg-text { color: $c-brand; font-weight: bold; }
/* 折叠卡片头：标题与箭头同一行，标题不再自带下边距 */
.card-collapse-head { display: flex; align-items: center; justify-content: space-between; min-height: 44px; box-sizing: border-box; padding: 0 2px; }
.card-title-inline { flex: 1; margin-bottom: 0; }
.collapse-arrow {
  display: inline-block; line-height: 1; font-size: 22px; color: $c-gray-500;
  transform: rotate(0deg); transition: transform $motion-base ease;
}
.collapse-arrow.open { transform: rotate(90deg); }
/* 高级设置内层沿用原卡片内容，但不再叠白底与投影 */
.advanced-body { display: flex; flex-direction: column; gap: $spr-24; margin-top: $spr-24; }
.advanced-body .settings-card,
.advanced-body .menu-section {
  margin: 0; padding: 0; background: transparent; box-shadow: none; border-radius: 0;
}
.settings-list { display: flex; flex-direction: column; gap: $spr-24; }
.setting-item { display: flex; flex-direction: column; gap: $spr-24; }
.setting-label { font-size: $fsr-28; color: $c-gray-500; }
.radio-group { display: flex; gap: $spr-16; flex-wrap: wrap; }
.radio-item {
  display: flex; align-items: center; justify-content: center;
  min-height: 44px; box-sizing: border-box;
  padding: 0 $spr-48; border-radius: $rr-pill;
  border: 1px solid $c-gray-200;
  background: $c-gray-100; color: $c-gray-500; font-size: $fsr-28;
  transition: all $motion-base;
}
.radio-item.active { background: $c-brand; border-color: $c-brand; color: $c-white; }
.checkbox-row { display: flex; align-items: center; gap: $spr-24; }
.checkbox-icon { font-size: $fsr-32; }
.checkbox-text { font-size: $fsr-28; color: $c-gray-900; }
.setting-hint { font-size: $fsr-24; color: $c-gray-500; margin-left: 44rpx; }

.menu-section {
  background: $c-surface; margin: $spr-40; padding: $spr-24 $spr-32;
  border-radius: $rr-32; box-shadow: $shadow-1;
}
.section-title { font-size: $fsr-32; font-weight: bold; color: $c-gray-900; margin-bottom: $spr-16; display: block; }
.menu-item {
  display: flex; align-items: center; padding: $spr-24 0;
  border-bottom: 1rpx solid $c-gray-100;
}
.menu-item:last-child { border-bottom: none; }
.menu-item.disabled { opacity: 0.4; }
.menu-icon-text { font-size: $fsr-36; margin-right: $spr-40; width: 48rpx; height: 48rpx; text-align: center; color: $c-gray-600; }
.menu-text { flex: 1; font-size: $fsr-32; color: $c-gray-900; }
.menu-badge {
  background: $c-error-text; color: $c-white; font-size: $fsr-24;
  padding: 4rpx 14rpx; border-radius: $rr-pill; margin-right: $spr-16;
}
.atlas-badge { background: $c-brand; }
.menu-arrow { font-size: $fsr-28; color: $c-gray-300; }

.about-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: $spr-16 0; border-bottom: 1rpx solid $c-gray-100;
}
.about-row:last-of-type { border-bottom: none; }
.about-label { font-size: $fsr-28; color: $c-gray-500; }
.about-value { font-size: $fsr-28; color: $c-gray-900; font-weight: bold; }

.debug-tip { display: block; margin-top: $spr-16; font-size: $fsr-24; color: $c-gray-500; }
.debug-actions { display: flex; margin-top: $spr-16; }
.debug-btn {
  flex: 1; height: 72rpx; line-height: 72rpx; text-align: center;
  margin-right: $spr-16; border-radius: 12rpx;
  background: $c-gray-100; color: $c-gray-900; font-size: $fsr-24;
}
.debug-btn:last-child { margin-right: 0; }
.debug-btn-exit { background: var(--c-error-bg); color: var(--c-error-text); }

/* 弹窗 */
.popup-mask { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); z-index: 999; }
.popup-bottom {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: $c-surface; border-radius: $rr-32 $rr-32 0 0;
  max-height: 80vh;
}
.popup-header {
  display: flex; align-items: center; padding: $spr-32;
  border-bottom: 1rpx solid $c-gray-100;
}
.popup-title { flex: 1; font-size: $fsr-32; font-weight: bold; color: $c-gray-900; }
.practice-btn {
  display: inline-flex; align-items: center;
  min-height: 44px; margin: -12px $spr-24 -12px 0;
  color: $c-brand; font-size: $fsr-28;
}
.wrong-rule-tip {
  display: block;
  padding: $spr-16 $spr-32 0;
  font-size: $fsr-24;
  color: $c-gray-500;
  line-height: 1.5;
}
/* 错题重练卷入口条：固定 52px，弹窗 80vh 不变，滚动区让出这段高度 */
.retry-paper-entry {
  display: flex; align-items: center;
  height: 52px; box-sizing: border-box;
  margin: $spr-24 $spr-32 0; padding: 0 $spr-24;
  background: $c-brand-soft; border-radius: $rr-24;
}
.retry-paper-entry.disabled { opacity: 0.55; }
.retry-paper-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.retry-paper-title { font-size: $fsr-28; font-weight: bold; color: $c-brand; line-height: 1.25; }
.retry-paper-desc { font-size: $fsr-24; color: $c-gray-500; line-height: 1.3; }
.retry-paper-count { font-size: $fsr-24; color: $c-brand; margin-left: $spr-16; }
.retry-paper-arrow { font-size: $fsr-32; color: $c-brand; margin-left: $spr-8; }
.close-btn {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: $fsr-32; color: $c-gray-500;
}
.wrong-scroll { max-height: calc(60vh - 52px); padding: $spr-24; }
/* 我的摘录 */
.notes-scroll { max-height: calc(80vh - 100rpx); padding: 0 $spr-24 $spr-24; box-sizing: border-box; }
.notes-group { margin-top: $spr-24; }
.notes-group-title { display: block; margin-bottom: 12rpx; font-size: $fsr-24; color: $c-gray-500; font-weight: bold; }
.note-item { padding: 20rpx; margin-bottom: $spr-16; background: $c-gray-50; border-radius: $rr-24; }
.note-item-head { display: flex; align-items: center; }
.note-item-name { flex: 1; min-width: 0; font-size: $fsr-28; font-weight: bold; color: $c-gray-900; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.note-item-time { margin-left: $spr-16; font-size: 24rpx; color: $c-gray-400; }
.note-item-text {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  margin-top: $spr-8; font-size: 26rpx; line-height: 1.45; color: $c-gray-600; overflow: hidden;
}
.notes-empty { padding: 80rpx $spr-24; text-align: center; }
.notes-empty-emoji { font-size: 64rpx; }
.notes-empty-title { display: block; margin-top: $spr-16; font-size: 30rpx; font-weight: bold; color: $c-gray-900; }
.notes-empty-desc { display: block; margin-top: 12rpx; font-size: 26rpx; line-height: 1.5; color: $c-gray-500; }
.notes-empty-btn { display: inline-block; margin-top: $spr-32; padding: 18rpx $spr-40; font-size: $fsr-28; color: $c-white; background: $c-brand; border-radius: $rr-pill; }
.empty-state { padding: $spr-16 0; }
.wrong-group { margin-bottom: $spr-40; }
.wrong-group-header { display: flex; justify-content: space-between; align-items: center; margin: $spr-24 0; }
.wrong-group-title { font-size: $fsr-28; color: $c-gray-600; font-weight: bold; }
.wrong-item { background: $c-gray-50; border-radius: $rr-24; padding: $spr-24; margin-bottom: $spr-16; }
.wrong-item-header { display: flex; justify-content: space-between; margin-bottom: $spr-24; }
.wrong-type-tag { font-size: $fsr-24; padding: 4rpx 12rpx; border-radius: $rr-16; }
.wrong-type-tag.choice { background: $c-brand-soft; color: $c-brand; }
.wrong-type-tag.judge { background: $c-warning-bg; color: $c-warning-text; }
.wrong-type-tag.fill { background: $c-success-bg; color: $c-success-text; }
.delete-btn {
  width: 44px; height: 44px; padding: 0;
  display: flex; align-items: center; justify-content: center;
  margin: -12px -9px -12px 0; box-sizing: border-box;
  color: $c-error-text; font-size: $fsr-28;
}
.wrong-question { font-size: $fsr-28; color: $c-gray-900; display: block; margin-bottom: $spr-24; line-height: 1.5; }
.wrong-answer { font-size: $fsr-28; color: $c-success-text; display: block; margin-bottom: $spr-8; }
.wrong-explanation { font-size: $fsr-24; color: $c-gray-500; display: block; line-height: 1.4; }
.wrong-item-actions { display: flex; justify-content: space-between; align-items: center; margin-top: $spr-16; }
.streak-info { font-size: $fsr-24; color: $c-gray-500; }
.master-btn {
  display: inline-flex; align-items: center; justify-content: center;
  min-height: 44px; margin: -11px 0; box-sizing: border-box;
  font-size: $fsr-24; color: $c-success-text; padding: 6rpx $spr-40;
  border: 1px solid $c-success-text; border-radius: $rr-pill;
}
/* 错因分布：单类样本满 5 才显示，未满时整块不渲染 */
.cause-dist {
  margin: $spr-16 $spr-32 0; padding: $spr-16 $spr-24;
  background: $c-brand-soft; border-radius: $rr-24;
}
.cause-dist-title { display: block; font-size: $fsr-24; color: $c-gray-500; line-height: 1.4; }
.cause-dist-row { display: flex; flex-wrap: wrap; margin-top: $spr-8; }
.cause-dist-item { display: flex; align-items: baseline; margin-right: $spr-24; }
.cause-dist-label { font-size: $fsr-24; font-weight: bold; color: $c-brand; }
.cause-dist-num { margin-left: $spr-8; font-size: $fsr-24; color: $c-gray-600; }
/* 错因行：结论在左，出口在右；两个点击区都 ≥44px 高 */
.wrong-cause-row {
  display: flex; align-items: center;
  margin-top: $spr-8; padding-top: $spr-8;
  border-top: 1rpx solid $c-gray-100;
}
.wrong-cause-label { flex: 1; min-width: 0; font-size: $fsr-24; color: $c-gray-600; }
.wrong-cause-label.dim { color: $c-gray-400; }
.wrong-cause-alt {
  min-height: 44px; line-height: 44px; padding: 0 $spr-16;
  font-size: $fsr-24; color: $c-gray-500;
}
.wrong-cause-exit {
  min-height: 44px; line-height: 44px; padding: 0 $spr-24;
  font-size: $fsr-24; font-weight: bold; color: $c-brand;
}

/* 导入 */
.import-content { padding: $spr-24; }
.import-textarea {
  width: 100%; height: 300rpx; border: 1rpx solid $c-gray-300;
  border-radius: $rr-24; padding: $spr-16; font-size: $fsr-24;
  box-sizing: border-box;
}
.import-btns { display: flex; gap: $spr-24; margin-top: $spr-24; }
.import-btn { flex: 1; text-align: center; padding: $spr-24; border-radius: $rr-24; font-size: $fsr-28; }
.import-btn.merge { background: $c-brand; color: $c-white; }
.import-btn.replace { background: $c-error-text; color: $c-white; }

/* 统计 */
.stats-scroll { max-height: 70vh; padding: $spr-24; }
.stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: $spr-16; margin-bottom: $spr-32; }
.stat-card { background: $c-gray-50; border-radius: $rr-24; padding: $spr-24; text-align: center; }
.stat-num { font-size: $fsr-40; font-weight: bold; color: $c-brand; display: block; }
.stat-label { font-size: $fsr-24; color: $c-gray-500; margin-top: $spr-8; display: block; }
.stats-detail { margin-top: $spr-24; }
.detail-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; margin-bottom: $spr-16; display: block; }
.trend-bars { display: flex; align-items: flex-end; justify-content: space-around; height: 200rpx; }
.trend-bar { display: flex; flex-direction: column; align-items: center; flex: 1; }
.trend-fill { width: 40rpx; background: $grad-brand-diag; border-radius: $rr-16 $rr-16 0 0; min-height: 4rpx; }
.trend-label { font-size: $fsr-24; color: $c-gray-500; margin-top: $spr-8; }
/* 验证指标：三项并排，数值为主；导出只走剪贴板，不做文件下载 */
.metrics-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: $spr-16; }
.metric-card { background: $c-brand-soft; border-radius: $rr-24; padding: $spr-16; text-align: center; }
.metric-value { display: block; font-size: $fsr-32; font-weight: bold; color: $c-brand; line-height: 1.2; }
.metric-label { display: block; margin-top: $spr-8; font-size: $fsr-24; color: $c-gray-900; }
.metric-hint { display: block; margin-top: 4rpx; font-size: 24rpx; color: $c-gray-500; line-height: 1.3; }
.metrics-derived { display: block; margin-top: $spr-16; font-size: 24rpx; color: $c-gray-500; line-height: 1.4; }
.metrics-copy {
  display: block; margin-top: $spr-16; padding: $spr-24 0;
  text-align: center; font-size: $fsr-28; font-weight: bold; color: $c-brand;
  border: 1px solid $c-brand; border-radius: $rr-pill;
}
.snapshot-btn { background: $c-brand-soft; }
.metrics-last { display: block; margin-top: $spr-16; font-size: 24rpx; color: $c-gray-500; text-align: center; }

/* 云同步 */
.cloud-login { display: flex; flex-direction: column; gap: $spr-40; }
.cloud-hint { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.cloud-footnote { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.cloud-login-btns { display: flex; gap: $spr-40; }
.cloud-btn { flex: 1; text-align: center; padding: $spr-40 0; border-radius: $rr-24; }
.cloud-btn.wechat { background: $c-success-text; }
.cloud-btn.phone { background: $c-brand; }
.cloud-btn.sync { background: $c-brand; }
.cloud-btn.logout { background: $c-gray-100; }
.cloud-btn-text { font-size: $fsr-28; color: $c-white; }
.cloud-btn.logout .cloud-btn-text { color: $c-gray-500; }
.cloud-logged { display: flex; flex-direction: column; gap: $spr-16; }
.cloud-status-row { display: flex; justify-content: space-between; align-items: center; }
.cloud-status-label { font-size: $fsr-28; color: $c-gray-500; }
.cloud-status-value { font-size: $fsr-28; color: $c-gray-900; }
.cloud-error { font-size: $fsr-24; color: $c-error-text; margin-top: $spr-24; display: block; }
/* 学习日期晚于今天的提示与修正入口 */
.date-warning { display: flex; flex-direction: column; gap: $spr-16; margin-top: $spr-24; padding: $spr-24; border: 1rpx solid $c-gray-200; border-radius: $rr-24; background: $c-gray-50; }
.date-warning-text { font-size: $fsr-24; color: $c-gray-900; line-height: 1.5; }
.date-warning-btn { align-self: flex-start; padding: $spr-16 $spr-40; border-radius: $rr-24; background: $c-brand; }
.date-warning-btn.disabled { opacity: 0.6; }
.date-warning-btn-text { font-size: $fsr-28; color: $c-white; }
/* 本机备份概况与恢复入口 */
.backup-panel { display: flex; flex-direction: column; gap: $spr-16; margin-top: $spr-24; padding: $spr-24; border: 1rpx solid $c-gray-200; border-radius: $rr-24; background: $c-surface; }
.backup-line { font-size: $fsr-24; color: $c-gray-900; }
.backup-note { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }

/* 账号表单 */
.cloud-form { display: flex; flex-direction: column; gap: $spr-40; }
.field { display: flex; flex-direction: column; gap: $spr-16; }
.field-label { font-size: $fsr-28; color: $c-gray-500; }
.field-input {
  border: 1rpx solid $c-gray-200;
  border-radius: $rr-24;
  padding: 0 $spr-24;
  font-size: $fsr-28;
  background: $c-gray-50;
  box-sizing: border-box;
  width: 100%;
  height: 84rpx;
  line-height: 44rpx;
}
.field-error { font-size: $fsr-24; color: $c-error-text; line-height: 1.4; }
.cloud-submit {
  background: $c-brand;
  border-radius: $rr-24; padding: $spr-24 0; text-align: center;
}
.cloud-submit.disabled { opacity: 0.6; }
.cloud-submit-text { font-size: $fsr-32; color: $c-white; font-weight: 600; }

/* 系统开启减少动效：表情与换装直接呈现终态 */
@media (prefers-reduced-motion: reduce) {
  .companion-mood-face,
  .companion-hero,
  .companion-entry-avatar,
  .companion-hero-heart {
    animation: none !important;
    opacity: 1 !important;
  }
  .companion-hero-wrap.is-away .companion-hero { animation: none !important; }
}

/* 鎏金底座：只加一层描边与光泽，不改文字 */
.title-card.gilded {
  border: 2rpx solid #e0b34c;
  box-shadow: $shadow-card, 0 0 0 4rpx rgba(224, 179, 76, 0.18);
}
.title-card.gilded .title-name { color: #a97a12; }
html[data-theme='dark'] .title-card.gilded .title-name { color: #f2c14e; }

/* 图鉴展柜：买了才渲染，纯陈列，不加任何数值 */
.display-case {
  background: $c-surface; margin: 0 $spr-40 $spr-40; padding: $spr-32;
  border-radius: $rr-card; box-shadow: $shadow-card;
}
.case-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; margin-top: $spr-16; }
.case-slot {
  display: flex; flex-direction: column; gap: 4rpx; padding: 12rpx 16rpx;
  border: 1rpx solid $c-gray-200; border-radius: $rr-16; background: $c-surface-2;
}
.case-name { font-size: 24rpx; color: $c-ink; line-height: 1.35; }
.case-stars { font-size: 24rpx; color: $c-warning-text; letter-spacing: 2rpx; }

/* ===== 典藏主题皮肤：只加氛围底纹与卡片描边，不改字号/文字颜色 ===== */
.skin-ink { background-image: linear-gradient(180deg, rgba(46, 58, 112, 0.18), rgba(46, 58, 112, 0) 460rpx); }
.skin-ink .user-card,
.skin-ink .title-card,
.skin-ink .display-case,
.skin-ink .resources-card,
.skin-ink .menu-item,
.skin-ink .shop-entry,
.skin-ink .companion-card {
  border: 1rpx solid rgba(90, 103, 216, 0.55);
}
.skin-mist { background-image: linear-gradient(180deg, rgba(66, 128, 120, 0.16), rgba(66, 128, 120, 0) 460rpx); }
.skin-mist .user-card,
.skin-mist .title-card,
.skin-mist .display-case,
.skin-mist .resources-card,
.skin-mist .menu-item,
.skin-mist .shop-entry,
.skin-mist .companion-card {
  border: 1rpx solid rgba(93, 143, 136, 0.55);
}
.skin-bamboo { background-image: linear-gradient(180deg, rgba(120, 138, 74, 0.16), rgba(120, 138, 74, 0) 460rpx); }
.skin-bamboo .user-card,
.skin-bamboo .title-card,
.skin-bamboo .display-case,
.skin-bamboo .resources-card,
.skin-bamboo .menu-item,
.skin-bamboo .shop-entry,
.skin-bamboo .companion-card {
  border: 1rpx solid rgba(124, 143, 82, 0.55);
}
.skin-star { background-image: linear-gradient(180deg, rgba(84, 70, 150, 0.18), rgba(84, 70, 150, 0) 460rpx); }
.skin-star .user-card,
.skin-star .title-card,
.skin-star .display-case,
.skin-star .resources-card,
.skin-star .menu-item,
.skin-star .shop-entry,
.skin-star .companion-card {
  border: 1rpx solid rgba(140, 120, 220, 0.6);
}

</style>

<style>
/* H5 页面转场：仅本页生效，opacity 不影响布局与 fixed 定位 */
@media (prefers-reduced-motion: no-preference) {
  @keyframes page-fade-in { from { opacity: 0.88; } to { opacity: 1; } }
  :global(uni-page[data-page="pages/profile/profile"]) { animation: page-fade-in 150ms ease-out; }
}
</style>
