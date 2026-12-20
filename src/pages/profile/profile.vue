<template>
  <view class="profile" :class="themeSkinClass">
    <!-- P01：用户头部压缩，左上 68px 头像 + 右侧姓名/等级/EXP，编辑入口右上 -->
    <view class="user-card">
      <view class="user-head">
        <view class="avatar-frame" :class="levelFrameClass">
          <view class="avatar">
            <UserAvatar :font="52" />
          </view>
        </view>
        <view class="user-info">
          <view class="user-name-row">
            <text class="user-name">{{ store.user.nickname }}</text>
            <text class="profile-edit-entry" data-action="edit-profile" @tap="openProfileEditor">编辑 ›</text>
          </view>
          <view class="user-meta-row">
            <text class="user-level">Lv.{{ store.user.level }}{{ levelMaxed ? ' · 满级' : '' }}</text>
            <text v-if="activeBadgeItem" class="user-badge">{{ activeBadgeItem.icon }} {{ activeBadgeItem.name }}</text>
          </view>
          <view class="exp-section">
            <view class="exp-bar">
              <view class="exp-fill" :style="{ width: expPercent + '%' }"></view>
            </view>
            <text class="exp-text">{{ levelMaxed ? ('已满级 · 累计 ' + store.user.exp + ' EXP') : (store.user.exp - store.expAtCurrentLevel(store.user.level) + ' / ' + store.expNeededForNextLevel(store.user.level) + ' EXP') }}</text>
          </view>
          <view v-if="collectionBadges.length" class="user-collection-badges">
            <text v-for="badge in collectionBadges" :key="badge.key" class="user-collection-badge">🗿 {{ badge.text }}</text>
          </view>
        </view>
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
        <text class="title-sheet-tip">等级称号随等级自动解锁，收藏称号靠集齐课卡，成就称号达成对应成就即得；三者共用同一个展示位，选一个其余自动让位。</text>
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
          <view v-if="titleState.achievementTitles.length" class="ts-group">
            <text class="ts-group-title">🏅 成就称号</text>
            <view class="ts-grid">
              <view
                v-for="item in titleState.achievementTitles"
                :key="item.id"
                class="ts-item"
                :class="{ on: item.complete, equipped: userStore.activeLevelTitle === LEVEL_TITLE_OFF && userStore.activeCardTitle === item.id }"
                :style="item.complete ? { '--ts-accent': item.accent, '--ts-tint': item.tint } : null"
                @tap="pickTitle(item)"
              >
                <text class="ts-name">{{ item.short }}</text>
                <text class="ts-state">{{ item.complete ? (userStore.activeLevelTitle === LEVEL_TITLE_OFF && userStore.activeCardTitle === item.id ? '佩戴中' : '已获得') : item.requirement }}</text>
              </view>
            </view>
          </view>
          <view v-if="titleState.suitTitles && titleState.suitTitles.length" class="ts-group">
            <text class="ts-group-title">✨ 学科外观称号</text>
            <view class="ts-grid">
              <view
                v-for="item in titleState.suitTitles"
                :key="item.id"
                class="ts-item"
                :class="{ on: item.complete, equipped: userStore.activeLevelTitle === LEVEL_TITLE_OFF && userStore.activeCardTitle === item.id }"
                :style="item.complete ? { '--ts-accent': item.accent, '--ts-tint': item.tint } : null"
                @tap="pickTitle(item)"
              >
                <text class="ts-name">{{ item.icon }} {{ item.short }}</text>
                <text class="ts-state">{{ item.complete ? (userStore.activeLevelTitle === LEVEL_TITLE_OFF && userStore.activeCardTitle === item.id ? '佩戴中' : '已获得') : '外观 ' + item.owned + '/' + item.total }}</text>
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
      <view class="menu-item" @tap="openKnowledgeAtlas">
        <view class="app-icon icon-atlas menu-icon-text"></view>
        <text class="menu-text">知识图鉴</text>
        <text class="menu-badge atlas-badge">已收录 {{ atlasProgress.collected }}/{{ atlasProgress.total }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="showNotes = true">
        <text class="menu-icon-text">📝</text>
        <text class="menu-text">我的摘录</text>
        <text v-if="noteTotal > 0" class="menu-badge is-neutral">{{ noteTotal }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="showWrongQuestions">
        <text class="menu-icon-text">📇</text>
        <text class="menu-text">错题本</text>
        <text class="menu-badge" v-if="store.wrongQuestions.length > 0">{{ store.wrongQuestions.length }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" @tap="openWrongBook">
        <text class="menu-icon-text">🗂️</text>
        <text class="menu-text">错题复习</text>
        <text class="menu-badge" v-if="store.reviewBookCounts.due > 0">待复习 {{ store.reviewBookCounts.due }}</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" :class="{ disabled: store.wrongQuestions.length === 0 }" @tap="startWrongPractice">
        <text class="menu-icon-text">🔄</text>
        <text class="menu-text">错题重练</text>
        <text v-if="store.wrongQuestions.length === 0" class="menu-reason">暂无错题</text>
        <text class="menu-arrow">›</text>
      </view>
      <view class="menu-item" :class="{ disabled: store.wrongQuestions.length === 0 }" @tap="clearWrongQuestions">
        <text class="menu-icon-text">🗑️</text>
        <text class="menu-text">清除错题本</text>
        <text v-if="store.wrongQuestions.length === 0" class="menu-reason">暂无可清</text>
        <text class="menu-arrow">›</text>
      </view>
    </view>

    <!-- 学习伙伴：入口卡片，点开弹层，不新增页面 -->
    <view class="companion-card" @tap="openCompanion">
      <view class="companion-entry-avatar">
        <XingyaThumb :w="44" :h="64" view="head" round :layers="companionLookLayers" :mood="userStore.companionMood.value" />
      </view>
      <view class="companion-entry-info">
        <text class="card-title companion-entry-title">🌱 学习伙伴</text>
        <text class="companion-entry-status">Lv.{{ userStore.companionLevel }} {{ companionLevelTitle }} · {{ companionMoodText }}</text>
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
        <text class="shop-entry-sub">徽章 {{ ownedBadgeCount }}/{{ shopItems.length }} · 单品 {{ ownedLayerCount }}/{{ layerShopItems.length }} · 知识卡 {{ companionOwnedCount }}/{{ companionCardTotal }}</text>
      </view>
      <text class="shop-entry-coins">{{ store.user.coins }} 金币</text>
      <text class="shop-entry-arrow">›</text>
    </view>


    <!-- 账号同步（登录后跨设备同步答题数据）：主列表层 -->
    <!-- #ifdef H5 || MP-WEIXIN -->
    <view class="settings-card">
      <text class="card-title">{{ standalone ? '💾 本机数据' : '☁️ 账号同步' }}</text>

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
          <text class="date-warning-btn-text">{{ restoring ? '恢复中…' : '从本机回退点恢复' }}</text>
        </view>
        <text v-if="backupInfo.restorable" class="backup-scope-hint">这里恢复的是本机自动备份/回退点，不是导出的存档文件；换机迁移请用下方「导入备份」选择 .json 文件。</text>
      </view>

      <!-- 云端模式的登录/账号状态；单机模式整体收起，只保留上方本机备份 -->
      <template v-if="!standalone">
      <text v-if="CLOUD_SYNC_EXPERIMENTAL" class="cloud-experimental">实验功能：跨设备同步尚未完成 2.x 双设备验证，建议同时保留本机备份。</text>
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
          <text class="cloud-status-label">状态</text>
          <text class="cloud-status-value" :class="'cloud-tone-' + syncHealth.tone">{{ syncHealth.label }}</text>
        </view>
        <view class="cloud-status-row">
          <text class="cloud-status-label">上次同步</text>
          <text class="cloud-status-value">{{ lastSyncText }}</text>
        </view>
        <view class="cloud-status-row" v-if="syncState.pending.length > 0">
          <text class="cloud-status-label">待同步</text>
          <text class="cloud-status-value">{{ syncState.pending.length }} 项</text>
        </view>
        <text class="cloud-health-detail">{{ syncHealth.detail }}</text>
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
      </template>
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

    <!-- 声音：音效与背景音乐两条独立音量，0 即关闭；档位记在本机 -->
    <view class="settings-card sfx-card">
      <text class="card-title">🎚 声音</text>
      <view class="sfx-row">
        <text class="sfx-label">音效</text>
        <slider
          class="sfx-slider"
          :value="settingsStore.sfxVolume"
          :min="0"
          :max="100"
          :step="1"
          activeColor="#C08A3E"
          backgroundColor="#E5E0D5"
          block-size="18"
          @changing="onSfxVolume"
          @change="onSfxVolumeChange"
        />
        <text class="sfx-value">{{ settingsStore.sfxVolume }}%</text>
      </view>
      <view class="sfx-row">
        <text class="sfx-label">音乐</text>
        <slider
          class="sfx-slider"
          :value="settingsStore.bgmVolume"
          :min="0"
          :max="100"
          :step="1"
          activeColor="#8FA98C"
          backgroundColor="#E5E0D5"
          block-size="18"
          @changing="onBgmVolume"
          @change="onBgmVolume"
        />
        <text class="sfx-value">{{ settingsStore.bgmVolume }}%</text>
      </view>
      <text class="sfx-hint">音乐默认压低垫底，答题反馈音优先；拖到 0 即关闭</text>
    </view>

    <!-- P04：关于与更新从「高级设置」移出，直接一行可见；进入半屏后才展示题库/内容包/署名与折叠诊断信息 -->
    <view class="settings-card about-entry-card">
      <view class="menu-item about-entry" data-entry="about-update" @tap="openAbout">
        <text class="menu-icon-text">ℹ️</text>
        <text class="menu-text">关于与更新</text>
        <text class="menu-about-version">v{{ appVersion }}</text>
        <text class="menu-arrow">›</text>
      </view>
    </view>

    <!-- 高级设置：只收真正低频的项（数据管理），默认不展开 -->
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
      <view class="menu-item" v-if="!standalone" @tap="toggleReportSwitch">
        <text class="menu-icon-text">📡</text>
        <text class="menu-text">学习数据上报 · {{ reportEnabled ? '已开启' : '已关闭' }}</text>
        <text class="menu-arrow">›</text>
      </view>
    </view>

      </view>
    </view>

    <!-- P04：关于与更新半屏：题库/内容包/署名；诊断信息默认折叠、等宽 12px、可复制 -->
    <view v-if="showAbout" class="popup-mask about-mask" data-role="about-sheet" @tap="closeAbout">
      <view class="popup-bottom about-sheet" @tap.stop>
        <view class="popup-header">
          <text class="popup-title">关于与更新</text>
          <text class="close-btn" data-action="close-about" @tap="closeAbout">✕</text>
        </view>
        <view class="about-sheet-body">
          <view class="about-hero">
            <text class="about-hero-name">星芽 · 时空探索</text>
            <text class="about-hero-version">v{{ appVersion }}</text>
          </view>
          <view class="about-row">
            <text class="about-label">题库</text>
            <text class="about-value">{{ quizVersion ? '已同步 · 25 册' : '待同步' }}</text>
          </view>
          <view class="about-row">
            <text class="about-label">内容包</text>
            <text class="about-value">{{ contentPackVersion || '包内资源' }}</text>
          </view>
          <view class="about-row">
            <text class="about-label">内容</text>
            <text class="about-value">知识卡 {{ ATLAS_TOTAL }} 张 · {{ getCardPackGroups().length }} 册</text>
          </view>
          <view class="about-row about-row-col">
            <text class="about-label">答题音乐</text>
            <text class="about-value">李斯特《钟》，Nano Yozakura 演奏，CC BY 3.0</text>
          </view>
          <view class="about-row about-row-col">
            <text class="about-label">平时音乐</text>
            <text class="about-value">Lofi Beat Loop（Seth_Makes_Sounds），CC0 免署名</text>
          </view>

          <view class="diag-head" data-action="toggle-diag" @tap="showDiagnostics = !showDiagnostics">
            <text class="diag-head-title">诊断信息</text>
            <text class="diag-head-link">{{ showDiagnostics ? '收起' : '展开' }} ›</text>
          </view>
          <view v-if="showDiagnostics" class="diag-body" data-role="diagnostics">
            <text class="diag-mono">题库哈希：{{ quizVersion || '待同步' }}</text>
            <text class="diag-mono">内容包版本：{{ contentPackVersion || '包内资源' }}</text>
            <text class="diag-mono">应用版本：v{{ appVersion }}</text>
            <view class="diag-copy" data-action="copy-diag" @tap="copyDiagnostics"><text>复制诊断信息</text></view>
          </view>

          <view class="about-actions">
            <view class="about-update-btn" data-action="open-update" @tap="openUpdatePage"><text>应用更新</text></view>
            <text class="about-update-note">查看版本说明、检查更新与下载状态</text>
          </view>
        </view>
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
          <!-- 优先选文件：WebView 原生 input[type=file]，不依赖额外 Capacitor 插件 -->
          <view class="import-file-row" @tap="pickBackupFile">
            <text class="import-file-btn">📂 选择存档文件（.json）</text>
            <text v-if="importFileName" class="import-file-name">{{ importFileName }}</text>
          </view>
          <text class="import-or">或直接粘贴备份 JSON：</text>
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

    <!-- 金币商店展示层：分组陈列全部消费项；金币直接读 userStore，买完即时刷新 -->
    <view v-if="showShop" class="shop-layer-mask" @tap="closeShop">
      <view class="shop-layer" :class="{ 'has-earn': shopEarnOpen }" @tap.stop>
        <view class="shop-layer-head">
          <text class="shop-layer-title">金币商店</text>
          <view class="shop-balance" :class="{ 'is-open': shopEarnOpen }" data-role="shop-balance" @tap.stop="toggleShopEarn">
            <view class="app-icon icon-coin shop-balance-icon"></view>
            <text class="shop-balance-num">{{ shopBalanceText }}</text>
            <text class="shop-balance-get" data-action="shop-earn">获取</text>
          </view>
          <text class="shop-layer-close" data-action="close-shop" @tap="closeShop">✕</text>
        </view>
        <!-- S03：不足/获取入口展开答题与任务途径，不再只靠 toast -->
        <view v-if="shopEarnOpen" class="shop-earn-panel" data-role="shop-earn-panel">
          <text class="shop-earn-title">怎么获得金币？</text>
          <text class="shop-earn-line">· 每日一题、闯关答题与周常任务都会奖励金币</text>
          <text class="shop-earn-line">· 完成每日任务/周常进度还能领取额外金币</text>
          <view class="shop-earn-actions">
            <text class="shop-earn-go" data-action="shop-go-earn" @tap.stop="goEarnCoins">去答题赚金币 ›</text>
            <text class="shop-earn-close" @tap.stop="shopEarnOpen = false">收起</text>
          </view>
        </view>
        <!-- S02：吸顶四段页签，固定在商店标题下方 -->
        <view v-if="!shopPartnerOpen" class="shop-tabs" data-role="shop-tabs">
          <view
            v-for="tab in shopTabs"
            :key="tab.key"
            class="shop-tab"
            :class="{ 'is-active': shopActiveTab === tab.key }"
            :data-tab="tab.key"
            @tap="jumpShopTab(tab)"
          >
            <text>{{ tab.label }}</text>
          </view>
        </view>
        <scroll-view v-show="!shopPartnerOpen" scroll-y class="shop-layer-scroll" :scroll-into-view="shopScrollInto" :scroll-with-animation="true">
          <!-- 徽章：一次性购买，买完可切换佩戴 -->
          <view id="shop-sec-badges" class="shop-group">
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
                  <text v-if="canEarnCoins(item.price, isOwned(item.id))" class="shop-row-earn" @tap.stop="goEarnCoins">去赚金币 ›</text>
                </view>
                <view
                  class="shop-btn"
                  :class="shopBtnClass(item.price, isOwned(item.id), userStore.activeBadge === item.id)"
                  :data-repeatable="shopItemRepeatable(item) ? 'true' : 'false'"
                  @tap="handleShopBuy(item, 'badge')"
                >
                  <text class="shop-btn-state">{{ shopBtnState(item.price, isOwned(item.id), userStore.activeBadge === item.id, '使用中', '佩戴') }}</text>
                </view>
              </view>
            </view>
          </view>

          <!-- 个人头像：金币购买，成就型可在成就达成后白拿 -->
          <view id="shop-sec-avatars" class="shop-group">
            <view class="shop-group-head">
              <text class="shop-group-title">🖼️ 个人头像</text>
              <text class="shop-group-meta">已拥有 {{ ownedAvatarCount }}/{{ shopAvatars.length }} · 成就头像达成即得</text>
            </view>
            <view class="shop-list">
              <view v-for="item in shopAvatars" :key="item.id" class="shop-row">
                <view class="shop-row-thumb avatar-thumb">
                  <image class="avatar-thumb-img" :src="item.src" mode="aspectFill" />
                </view>
                <view class="shop-row-info">
                  <text class="shop-row-name">{{ tierName(item.tier) }} · {{ item.name }}</text>
                  <text class="shop-row-sub">{{ avatarSourceText(item) }}</text>
                  <text v-if="canEarnCoins(item.price, avatarItemOwned(item))" class="shop-row-earn" @tap.stop="goEarnCoins">去赚金币 ›</text>
                </view>
                <view
                  class="shop-btn"
                  :class="shopBtnClass(item.price, avatarItemOwned(item), userStore.avatar === item.id)"
                  :data-repeatable="shopItemRepeatable(item) ? 'true' : 'false'"
                  @tap="handleShopBuy(item, 'avatar')"
                >
                  <text class="shop-btn-state">{{ shopBtnState(item.price, avatarItemOwned(item), userStore.avatar === item.id, '使用中', '使用') }}</text>
                </view>
              </view>
            </view>
          </view>

          <!-- 伙伴单品：与伙伴页共用同一套分类衣橱子视图；入口只做摘要，进入后返回保留列表位置 -->
          <view id="shop-sec-partner" class="shop-group">
            <view class="shop-group-head">
              <text class="shop-group-title">🧥 伙伴单品</text>
              <text class="shop-group-meta">已拥有 {{ ownedLayerCount }}/{{ layerShopItems.length }} · 分类衣橱</text>
            </view>
            <view class="shop-partner-entry" data-entry="partner-wardrobe" @tap="openShopPartner">
              <view class="shop-partner-entry-icon">
                <text>🧥</text>
              </view>
              <view class="shop-partner-entry-info">
                <text class="shop-partner-entry-title">进入伙伴单品衣橱</text>
                <text class="shop-partner-entry-sub">{{ layerShopGroups.length }} 个分类 · {{ layerShopItems.length }} 件在售 · 金币 / 成就 / 套装件分开筛选</text>
              </view>
              <text class="shop-partner-entry-btn">进入 ›</text>
            </view>
          </view>

          <!-- 典藏商店（主题外观）：只卖外观，按季分批上架，未上架只展示不可购买 -->
          <view id="shop-sec-theme" class="shop-group">
            <view class="shop-group-head">
              <text class="shop-group-title">🏛 典藏商店 · 主题</text>
              <text class="shop-group-meta">已拥有 {{ ownedShopCount }}/{{ shopList.length }} · 第 {{ shopSeason }} 季</text>
            </view>
            <view class="shop-list">
              <view v-for="item in shopList" :key="item.id" class="shop-row">
                <view class="shop-row-thumb"><text class="shop-row-emoji">{{ item.icon }}</text></view>
                <view class="shop-row-info">
                  <text class="shop-row-name">{{ item.name }}</text>
                  <text class="shop-row-sub">{{ item.available ? item.desc : ('第 ' + item.season + ' 季上架') }}</text>
                  <text v-if="canEarnCoins(item.price, item.owned, item.available)" class="shop-row-earn" @tap.stop="goEarnCoins">去赚金币 ›</text>
                </view>
                <view
                  class="shop-btn"
                  :class="shopBtnClass(item.price, item.owned, isShopActive(item), item.available)"
                  :data-repeatable="shopItemRepeatable(item) ? 'true' : 'false'"
                  @tap="handleShopBuy(item, 'shop')"
                >
                  <text class="shop-btn-state">{{ shopBtnState(item.price, item.owned, isShopActive(item), '使用中', '使用', item.available) }}</text>
                </view>
              </view>
            </view>
          </view>

          <!-- 旅程藏品：成就/探索收录物，不出售，独立成组不混进购买列表 -->
          <view id="shop-sec-collectibles" class="shop-group shop-group-collectibles" data-group="collectibles">
            <view class="shop-group-head">
              <text class="shop-group-title">🧭 成就 / 藏品</text>
              <text class="shop-group-meta">已收录 {{ ownedCollectibleCount }}/{{ collectibles.length }} · 仅展示不出售</text>
            </view>
            <view class="collect-list">
              <view
                v-for="item in collectibles"
                :key="item.id"
                class="collect-item"
                :class="{ owned: userStore.hasShopItem(item.id) }"
              >
                <text class="collect-icon">{{ item.icon }}</text>
                <view class="collect-info">
                  <text class="collect-name">{{ item.name }}</text>
                  <text class="collect-desc">{{ userStore.hasShopItem(item.id) ? '已收录' : item.desc }}</text>
                </view>
              </view>
            </view>
          </view>

        </scroll-view>
        <!-- 伙伴单品子视图：复用伙伴页的 PartnerWardrobe，分类状态与试穿页共享，操作走购买/穿戴事务 -->
        <view v-if="shopPartnerOpen" class="shop-partner-view">
          <PartnerWardrobe
            mode="shop"
            :owned="userStore.companionOutfits.owned"
            :achievements="store.achievements"
            :layers="companionLookLayers"
            :try-on-map="EMPTY_TRY_ON"
            :coins="userStore.coins"
            @wear="onWardrobeWear"
            @buy="onWardrobeBuy"
            @remove="onWardrobeRemove"
            @done="closeShopPartner"
          />
        </view>
        <!-- S04：可重复购买商品数量确认层（− 1 + / 快捷 1·5·10 / 单价 / 合计 / 差额 / 确认）；唯一商品不会进入这里 -->
        <view v-if="shopQty" class="shop-qty-mask" data-role="shop-qty-mask" @tap="closeShopQty">
          <view class="shop-qty-panel" data-role="shop-qty-panel" @tap.stop>
            <view class="shop-qty-head">
              <text class="shop-qty-title">{{ shopQty.item.name }}</text>
              <text class="shop-qty-close" data-action="qty-close" @tap="closeShopQty">✕</text>
            </view>
            <text class="shop-qty-unit">单价 {{ shopQtyView.unitPrice }} 金币</text>
            <view class="shop-qty-stepper">
              <view
                class="shop-qty-step"
                :class="{ 'is-disabled': shopQty.quantity <= 1 }"
                data-action="qty-minus"
                @tap="changeShopQty(-1)"
              >
                <text>−</text>
              </view>
              <text class="shop-qty-num" data-role="qty-num">{{ shopQty.quantity }}</text>
              <view class="shop-qty-step" data-action="qty-plus" @tap="changeShopQty(1)">
                <text>＋</text>
              </view>
            </view>
            <view class="shop-qty-quick">
              <text
                v-for="q in shopQtyView.quick"
                :key="q.value"
                class="shop-qty-chip"
                :class="{ 'is-active': q.active }"
                :data-qty="q.value"
                @tap="setShopQty(q.value)"
              >
                {{ q.value }}
              </text>
            </view>
            <view class="shop-qty-summary">
              <text class="shop-qty-summary-label">合计</text>
              <text class="shop-qty-summary-total" data-role="qty-total">{{ shopQtyView.total }} 金币</text>
            </view>
            <text v-if="shopQtyView.shortfall > 0" class="shop-qty-short" data-role="qty-short">
              金币不足 · 还差 {{ shopQtyView.shortfall }} 金币
            </text>
            <text v-else class="shop-qty-balance" data-role="qty-balance">
              余额 {{ shopQtyView.coins }} 金币 · 剩余 {{ shopQtyView.coins - shopQtyView.total }}
            </text>
            <view class="shop-qty-actions">
              <view class="shop-qty-btn is-ghost" data-action="qty-cancel" @tap="closeShopQty"><text>取消</text></view>
              <view
                class="shop-qty-btn is-primary"
                :class="{ 'is-disabled': !shopQtyView.canConfirm }"
                :data-disabled="shopQtyView.canConfirm ? 'false' : 'true'"
                data-action="qty-confirm"
                @tap="confirmShopQty"
              >
                <text>{{ shopQtyView.shortfall > 0 ? '余额不足' : '确认购买' }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 编辑资料：昵称 + 头像库（图片仅在打开面板时加载） -->
    <view v-if="profileEditorOpen" class="profile-editor-mask" @tap="closeProfileEditor">
      <view class="profile-editor" @tap.stop>
        <view class="profile-editor-head">
          <text class="profile-editor-title">编辑资料</text>
          <text class="profile-editor-close" @tap="closeProfileEditor">✕</text>
        </view>
        <view class="profile-nick-row">
          <text class="profile-nick-label">昵称</text>
          <input
            v-model="nickDraft"
            class="profile-nick-input"
            maxlength="12"
            placeholder="1-12 个字符，不能为空"
            placeholder-class="profile-nick-ph"
          />
          <text class="profile-nick-count">{{ nickCount }}/12</text>
        </view>
        <text v-if="nickError" class="profile-nick-error">{{ nickError }}</text>
        <scroll-view scroll-y class="profile-avatar-scroll">
          <view v-for="group in avatarGroups" :key="group.key" class="profile-avatar-group">
            <view class="profile-avatar-group-head">
              <text class="profile-avatar-group-title">{{ group.name }} · {{ group.desc }}</text>
              <text class="profile-avatar-group-sub">{{ group.hint }}</text>
            </view>
            <view class="profile-avatar-grid">
              <view
                v-for="item in group.items"
                :key="item.id"
                class="profile-avatar-cell"
                :class="{ active: draftAvatar === item.id, locked: !avatarItemOwned(item) }"
                @tap="pickAvatarItem(item)"
              >
                <image class="profile-avatar-img" :src="item.src" mode="aspectFill" />
                <text class="profile-avatar-name">{{ item.name }}</text>
                <text class="profile-avatar-state">{{ avatarCellState(item) }}</text>
                <text v-if="item.achievement && !avatarItemOwned(item)" class="profile-avatar-badge">成就</text>
              </view>
            </view>
          </view>
          <view class="profile-avatar-reset" :class="{ active: draftAvatar === '' }" @tap="draftAvatar = ''">
            <text>恢复默认头像（昵称首字 + 剪影）</text>
          </view>
        </scroll-view>
        <view class="profile-editor-actions">
          <text class="profile-editor-cancel" @tap="closeProfileEditor">取消</text>
          <text class="profile-editor-save" @tap="saveProfile">保存</text>
        </view>
      </view>
    </view>

    <!-- 学习伙伴：独立页面 /packageQuiz/companion/companion，个人页不再承载弹层 -->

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
        <!-- 错题复习三计数：已掌握 / 待复习（含逾期）/ 顽固 -->
        <view class="wb-counts">
          <text class="wb-count">已掌握 {{ store.reviewBookCounts.mastered }}</text>
          <text class="wb-count">待复习 {{ store.reviewBookCounts.due }}</text>
          <text class="wb-count stubborn">顽固 {{ store.reviewBookCounts.stubborn }}</text>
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
          本页重练只算当日纠错，不改变掌握状态；原题与同类变式都答对后，去「错题复习」里自动移出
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
                  <text class="streak-info">纠错只算当日</text>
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
import { onShow, onHide, onUnload, onBackPress } from '@dcloudio/uni-app'
import { useGameStore } from '../../stores'
import { useSettingsStore } from '../../stores/settings'
import { useUserStore, COIN_BADGES } from '../../stores/user'
import { THEME_OPTIONS } from '../../utils/theme'
import { sfx, configureAudio, setBgmScene } from '../../utils/sfx'
import { dataManager } from '../../utils/dataManager'
import { typeNames } from '../../utils/questionConfig'
import { WRONG_RETRY_LIMIT } from '../../utils/constants'
import { RETRY_MIN_SIZE } from '../../utils/reviewQueue'
import { getVolumeLabel, getVolumeTitle, getLastVolumeTitle, getSubjectLabel } from '../../utils/volumeTitle'
import { SHOP_CURRENT_SEASON, getShopItems, THEME_CLASS } from '../../utils/shop'
import { buildCardTitleState } from '../../utils/cardTitle'
import { LEVEL_TITLE_OFF, LEVEL_TITLE_AUTO, LEVEL_TITLES as LEVEL_IDENTITY_TITLES, resolveLevelTitle, getLevelFrame, isMaxLevel } from '../../utils/levelIdentity'
import { ATLAS_TOTAL } from '../../utils/knowledgeAtlas'
import { buildWeeklyList, getWeekStudyDays } from '../../utils/weeklyTasks'
import { getLocalDateKey } from '../../utils/dailyQuiz'
import {
  getCardPool,
  getCardPackGroups,
  moodLabel,
  companionTitleFor
} from '../../utils/companion'
import XingyaThumb from '../../components/XingyaThumb.vue'
import UserAvatar from '../../components/UserAvatar.vue'
import PartnerWardrobe from '../../components/PartnerWardrobe.vue'
import { WARDROBE_SLOTS, SLOT_NAMES, layerOwnedBy } from '../../utils/partnerItems'
import { shelfItemsOfSlot } from '../../utils/partnerShelf'
import { AVATAR_TIERS, SHOP_AVATARS, avatarsOfTier, avatarOwned } from '../../utils/avatarLibrary'
import {
  buildShopQuantityView,
  isRepeatableShopItem,
  normalizeShopQuantity,
  runRepeatShopOrder
} from '../../utils/shopQuantity'
import { COLLECTIBLES } from '../../utils/contentCoinPolicy'
import { collectionProgress as buildCollectionProgress } from '../../utils/collectibles'
import { lockPageScroll, unlockPageScroll, resetPageScroll } from '../../utils/scrollLock'
import { unlockCardsFromProgress, countOwnedCards } from '../../utils/cardUnlock'
import { countAllNotes } from '../../utils/cardNotes'
import { questionBelongsToCard } from '../../utils/cardContent'
import { getWrongCause, buildCauseContext, getCauseDistribution, CAUSE_META } from '../../utils/wrongCause'
import { applyReportSwitch } from '../../utils/uploadQueue'
import { isReportEnabled } from '../../utils/collectionConfig'
import { recordEvent } from '../../utils/eventLog'
import { parseQuestionLesson } from '../../utils/masteryHeat'
import { buildChapterTag, parseLevelId } from '../../utils/levelUtils'
import EmptyState from '../../components/EmptyState.vue'
// #ifdef H5 || MP-WEIXIN
import { getSyncState, onSyncStateChange, signIn, signOut, syncNow, overwriteStudyDate } from '../../utils/cloudSync'
import { getCloudSyncHealth, CLOUD_SYNC_EXPERIMENTAL } from '../../utils/cloudSyncHealth'
// #endif
import { isStandaloneMode } from '../../utils/standalone'
import { checkForUpdates } from '../../utils/appUpdate/updater'
import { isUpdaterSupported } from '../../utils/appUpdate/native'
import { getActiveContentVersion } from '../../utils/appUpdate/contentStore'
import { getLocalBackupInfo, restoreLocalBackup, hasLocalDamagedStorage, ensureLocalBackup } from '../../utils/localBackup'

const standalone = isStandaloneMode()

const store = useGameStore()
const settingsStore = useSettingsStore()
const userStore = useUserStore()
const themeOptions = THEME_OPTIONS
const chooseTheme = (mode) => {
  userStore.setThemeMode(mode)
}
// 声音：音效与音乐两条独立音量（0-100），0 即关闭，档位写入设置层
const applyAudioSettings = () => {
  configureAudio({ sfxVolume: settingsStore.sfxVolume, bgmVolume: settingsStore.bgmVolume })
}
const onSfxVolume = (e) => {
  settingsStore.updateSettings({ sfxVolume: e.detail.value })
  applyAudioSettings()
}
const onSfxVolumeChange = (e) => {
  onSfxVolume(e)
  sfx.preview()
}
const onBgmVolume = (e) => {
  settingsStore.updateSettings({ bgmVolume: e.detail.value })
  applyAudioSettings()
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
const titleState = computed(() => buildCardTitleState(userStore.companionCards.owned, store.achievements, userStore.companionOutfits.owned))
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
const openTitleSheet = () => {
  if (titleSheetOpen.value) return
  titleSheetOpen.value = true
  lockPageScroll()
}
const closeTitleSheet = () => {
  if (!titleSheetOpen.value) return
  titleSheetOpen.value = false
  unlockPageScroll()
}
const pickTitle = (item) => {
  if (!item) return
  if (!item.complete) {
    const tip = item.kind === 'achievement'
      ? `成就未达成：${item.requirement}`
      : `集齐 ${item.remaining} 张后获得`
    uni.showToast({ title: tip, icon: 'none' })
    return
  }
  const same = userStore.activeCardTitle === item.id
  userStore.equipCardTitle(same ? '' : item.id, store.achievements)
  // 佩戴收藏称号时关闭等级称号；取消佩戴则回到等级称号自动取最高
  if (same) userStore.setLevelTitle(LEVEL_TITLE_AUTO)
  else useCardTitleSlot()
  uni.showToast({ title: same ? '已取消佩戴' : `已佩戴「${item.name}」`, icon: 'none' })
}
// 弹层（商店 / 资料编辑 / 称号半屏）开着时离开：卸载或 tabBar 切页都要把 H5 body 滚动锁释放，
// 否则锁计数会带到其它页面、body 一直 overflow:hidden
const releaseOverlays = () => {
  showShop.value = false
  shopPartnerOpen.value = false
  profileEditorOpen.value = false
  titleSheetOpen.value = false
  resetPageScroll()
}
onUnload(releaseOverlays)
// 切后台只释放 body 滚动锁：资料编辑草稿与称号半屏状态保留，回前台由 onShow 重新补锁
onHide(() => {
  resetPageScroll()
})
onBackPress(() => {
  if (showAbout.value) {
    closeAbout()
    return true
  }
  if (titleSheetOpen.value) {
    closeTitleSheet()
    return true
  }
  if (showShop.value) {
    if (shopPartnerOpen.value) {
      closeShopPartner()
      return true
    }
    closeShop()
    return true
  }
  if (profileEditorOpen.value) {
    closeProfileEditor()
    return true
  }
  return false
})
onShow(() => {
  // 从后台回来时弹层还在：补回滚动锁，避免半屏/商店下方的页面跟着滚
  if (showShop.value || profileEditorOpen.value || titleSheetOpen.value) {
    lockPageScroll()
  }
  refreshVolumeTitle()
  // 云同步可能改写设置层，进页时以 store 为准重新对齐音量；静态页走 lofi
  applyAudioSettings()
  setBgmScene('lofi')
  reportEnabled.value = isReportEnabled()
  // 回到前台可能已跨周：先归一当前周账本，入口摘要与周常页同源
  store.refreshWeekly()
  // 备份概况与损坏检测每次进入都重算：单机模式顺带补齐当天的本机快照
  ensureLocalBackup()
  refreshBackupState()
  // 进入个人页即按本地日结算：跨天衰减与每日次数重置，入口卡显示的是当天状态
  captureSettle(userStore.settleCompanion(store.getTodayStr(), store.achievements.includes('combo_master')))
  // 知识卡答题解锁：只补卡与成套记录，不发金币
  userStore.settleCardSets()
  const cardUnlock = unlockCardsFromProgress(store, userStore)
  if (cardUnlock && cardUnlock.count > 0) {
    uni.showToast({ title: `答题解锁 ${cardUnlock.count} 张知识卡`, icon: 'none' })
  }
  // C01：伙伴页「商店」快捷入口跳转后自动打开金币商店
  try {
    if (uni.getStorageSync('ste.pending-open-shop')) {
      uni.removeStorageSync('ste.pending-open-shop')
      openShop()
    }
  } catch (error) { /* 忽略存储异常 */ }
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
// weeklyTick：跨天/回前台时强制重算，避免整夜挂着仍显示上周完成数
const weeklyTick = ref(0)
const weeklySummary = computed(() => {
  weeklyTick.value
  return buildWeeklyList(store)
})
const weeklyDone = computed(() => weeklySummary.value.tasks.filter(t => t.done).length)
const weeklyTotal = computed(() => weeklySummary.value.tasks.length)
const openWeeklyTasks = () => {
  uni.navigateTo({ url: '/packageQuiz/weekly/weekly' })
}

const openParentReport = () => {
  uni.navigateTo({ url: '/packageQuiz/parent-report/parent-report' })
}

const openWrongBook = () => {
  uni.navigateTo({ url: '/packageQuiz/wrong-book/wrong-book' })
}

// 周报口径的学习天数：与周常 activeDays 同源，有作答即算（空卷不算）
const reportDays = computed(() => getWeekStudyDays(store))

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
// 主页徽记：单科集齐展示该科称号，全收集展示「万物收藏家」；零金币零经验
const collectionBadges = computed(() => {
  const progress = buildCollectionProgress(userStore.companionCollection)
  const list = progress.subjects.filter((s) => s.completed).map((s) => ({ key: s.id, text: s.reward.title }))
  if (progress.all) list.unshift({ key: 'all', text: progress.allReward.title })
  return list
})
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

// ==================== 学习伙伴 ====================
// 伙伴详情已拆到独立页面 /packageQuiz/companion/companion，个人页只保留入口卡与金币商店
const todayKey = () => store.getTodayStr()
const hasComboMaster = computed(() => store.achievements.includes('combo_master'))
const companionMoodText = computed(() => moodLabel(userStore.companionMood.value))
const companionLevelTitle = computed(() => (userStore.companionLevel >= 10 ? '同行者 · 已满级' : companionTitleFor(userStore.companionLevel)))
// 伙伴角色（学者 / 侦察）已下架：商店不再上架，老档 wearingCharacter 字段只读保留
// 入口卡小头像接当前 look（与伙伴页/答题页同一份快照缓存）
const companionLookLayers = computed(() => (userStore.companionOutfits && userStore.companionOutfits.layers) || {})
// 金币商店：独立展示层，个人页只留入口
const showShop = ref(false)
// 伙伴单品子视图：在商店半屏内切换，不关闭商店；v-show 保留商品总览滚动位置
const shopPartnerOpen = ref(false)
// S02：吸顶四段页签，锚点滚动到各分组（旅程藏品归入成就/藏品，不混进购买组）
const shopTabs = [
  { key: 'badges', label: '徽章', id: 'shop-sec-badges' },
  { key: 'avatars', label: '头像', id: 'shop-sec-avatars' },
  { key: 'partner', label: '伙伴单品', id: 'shop-sec-partner' },
  { key: 'theme', label: '主题', id: 'shop-sec-theme' }
]
const shopActiveTab = ref('badges')
const shopScrollInto = ref('')
const shopEarnOpen = ref(false)
// S04：数量确认层（只对 repeatable === true 的商品生效）
const shopQty = ref(null)
const EMPTY_TRY_ON = Object.freeze({})
const formatShopCoins = (value) => Math.max(0, Math.floor(Number(value) || 0)).toLocaleString('en-US')
const shopBalanceText = computed(() => formatShopCoins(userStore.coins))
const shopQtyView = computed(() => {
  if (!shopQty.value) return buildShopQuantityView({ price: 0 }, 1, userStore.coins)
  return buildShopQuantityView(shopQty.value.item, shopQty.value.quantity, userStore.coins)
})
const shopItemRepeatable = (item) => isRepeatableShopItem(item)
const toggleShopEarn = () => {
  shopEarnOpen.value = !shopEarnOpen.value
}
const jumpShopTab = (tab) => {
  if (!tab) return
  shopActiveTab.value = tab.key
  // 同一页签连点也重新滚动到分组顶部
  shopScrollInto.value = ''
  setTimeout(() => { shopScrollInto.value = tab.id }, 0)
}
const openShopPartner = () => {
  shopPartnerOpen.value = true
}
const closeShopPartner = () => {
  shopPartnerOpen.value = false
}
const openShopQuantity = (item, kind = '') => {
  if (!isRepeatableShopItem(item)) return false
  shopQty.value = { item, kind, quantity: 1 }
  return true
}
const closeShopQty = () => {
  shopQty.value = null
}
const setShopQty = (value) => {
  if (!shopQty.value) return
  shopQty.value = { ...shopQty.value, quantity: normalizeShopQuantity(value) }
}
const changeShopQty = (delta) => {
  if (!shopQty.value) return
  setShopQty(Number(shopQty.value.quantity || 1) + Number(delta || 0))
}
const confirmShopQty = () => {
  if (!shopQty.value) return
  const { item, quantity } = shopQty.value
  const res = runRepeatShopOrder({
    item,
    quantity,
    coins: userStore.coins,
    execute: item && typeof item.repeatPurchase === 'function' ? item.repeatPurchase : null
  })
  if (!res.ok) {
    if (res.reason === 'poor') uni.showToast({ title: `金币不足 · 还差 ${res.shortfall}`, icon: 'none' })
    else if (res.reason === 'unavailable') uni.showToast({ title: '该商品暂不支持批量购买', icon: 'none' })
    else if (res.reason === 'failed') uni.showToast({ title: '购买未完成，请重试', icon: 'none' })
    return
  }
  closeShopQty()
  uni.showToast({ title: `已购买 ${res.order.quantity} 件`, icon: 'none' })
}
// 唯一商品仍走原单件事务；只有 repeatable 商品才打开数量确认层
const handleShopBuy = (item, kind) => {
  if (!item) return
  if (kind === 'badge') {
    if (isOwned(item.id)) return equip(item.id)
    if (openShopQuantity(item, kind)) return
    return buy(item)
  }
  if (kind === 'avatar') {
    if (avatarItemOwned(item)) return useAvatarItem(item)
    if (openShopQuantity(item, kind)) return
    return buyAvatarItem(item)
  }
  if (kind === 'shop') {
    if (!item.available || item.owned) return onShopTap(item)
    if (openShopQuantity(item, kind)) return
    return onShopTap(item)
  }
}
const openShop = () => {
  // 与称号半屏同口径的幂等开关：连点不重复 lockPageScroll，避免计数漂移后页面锁死
  if (showShop.value) return
  showShop.value = true
  lockPageScroll()
}
const closeShop = () => {
  if (!showShop.value) return
  shopPartnerOpen.value = false
  shopQty.value = null
  shopEarnOpen.value = false
  showShop.value = false
  unlockPageScroll()
}
// S01：价格与购买动作合并成一个按钮；不足态白底描边 + 可读灰字，并给「去赚金币」入口
const shopBtnState = (price, ownedFlag, activeFlag, activeWord = '使用中', useWord = '使用', availableFlag = true) => {
  if (!availableFlag) return '未上架'
  if (ownedFlag || !price) return activeFlag ? activeWord : useWord
  if (userStore.coins < price) return `金币不足·差${price - userStore.coins}`
  return `${price} 金币`
}
const shopBtnClass = (price, ownedFlag, activeFlag, availableFlag = true) => ({
  'is-owned': Boolean(ownedFlag) || !availableFlag,
  'is-active': Boolean(ownedFlag) && Boolean(activeFlag),
  'is-poor': Boolean(availableFlag) && !ownedFlag && price > 0 && userStore.coins < price
})
const canEarnCoins = (price, ownedFlag, availableFlag = true) => (
  Boolean(availableFlag) && !ownedFlag && price > 0 && userStore.coins < price
)
const goEarnCoins = () => {
  closeShop()
  uni.switchTab({ url: '/pages/index/index' })
}
// 商店分组汇总：入口与组头统一展示「已拥有/总数」
const ownedBadgeCount = computed(() => shopItems.filter((i) => isOwned(i.id)).length)
// 伙伴单品：按 15 个槽位分组陈列；分母只算在售件，不把旧版 id 并进来。
// 展示过滤只影响货架，旧配饰的 owned / wearing 与渲染仍走原数据。
const layerShopGroups = computed(() => WARDROBE_SLOTS.map((slot) => {
  const items = shelfItemsOfSlot(slot).map((item) => ({ ...item, slotName: SLOT_NAMES[slot] }))
  return {
    slot,
    name: SLOT_NAMES[slot],
    items,
    owned: items.filter((i) => layerItemOwned(i.id)).length
  }
}).filter((group) => group.items.length > 0))
const layerShopItems = computed(() => layerShopGroups.value.reduce((list, group) => list.concat(group.items), []))
const ownedLayerCount = computed(() => layerShopItems.value.filter((i) => layerItemOwned(i.id)).length)
const layerItemOwned = (id) => layerOwnedBy(id, userStore.companionOutfits.owned, store.achievements)
const layerResultToast = (res, okText) => {
  if (!res || !res.ok) return
  const removed = res.removed || []
  const title = removed.length
    ? `${okText}，已自动摘下${removed.map((r) => r.name).join('、')}`
    : okText
  uni.showToast({ title, icon: 'none' })
}
// PartnerWardrobe（商店模式）事件：确认层已在组件内完成，这里只做真实事务与提示
const onWardrobeWear = (slot, item) => {
  if (!item) return
  const res = userStore.wearPartnerLayer(slot, item.id, layerItemOwned(item.id))
  layerResultToast(res, `已换上${item.name}`)
}
const onWardrobeBuy = (slot, item) => {
  if (!item) return
  if (userStore.coins < item.price) {
    poorToast(item.price)
    return
  }
  const res = userStore.buyPartnerLayer(slot, item.id)
  if (!res || !res.ok) {
    if (res && res.reason === 'poor') poorToast(item.price)
    else if (res && res.reason === 'locked') {
      uni.showToast({ title: item.contentHold ? '内容审核中，暂不可购买' : '该件已锁定，暂不可购买', icon: 'none' })
    }
    return
  }
  layerResultToast(res, `已获得 ${item.name}`)
}
const onWardrobeRemove = (slot, item) => {
  const res = userStore.removePartnerLayer(slot)
  if (!res || !res.ok) return
  uni.showToast({ title: `已取下${(item && item.name) || '当前件'}；拥有权已保留`, icon: 'none' })
}

// 头像库：选择器 + 商店共用同一份拥有判定（金币已购 ∪ 成就达成）
const shopAvatars = SHOP_AVATARS
const avatarGroups = AVATAR_TIERS.map((tier) => {
  const items = avatarsOfTier(tier.key)
  const sold = items.filter((item) => item.price > 0)
  const achievedOnly = items.filter((item) => item.achievement && item.price === 0)
  const hint = tier.key === 'common' || tier.key === 'rare'
    ? `${sold.length ? sold[0].price : 0} 金币`
    : `${sold.length} 张可购买 · ${achievedOnly.length} 张仅成就`
  return { ...tier, hint, items }
})
const tierName = (key) => {
  const tier = AVATAR_TIERS.find((t) => t.key === key)
  return tier ? tier.name : ''
}
const avatarAchieved = (item) => Boolean(item.achievement && Array.isArray(store.achievements) && store.achievements.includes(item.achievement))
const avatarItemOwned = (item) => avatarOwned(item.id, userStore.ownedAvatars, store.achievements)
const ownedAvatarCount = computed(() => shopAvatars.filter((item) => avatarItemOwned(item)).length)
const collectibles = COLLECTIBLES
const ownedCollectibleCount = computed(() => collectibles.filter((item) => userStore.hasShopItem(item.id)).length)
const avatarCellState = (item) => {
  if (draftAvatar.value === item.id) return '使用中'
  if (avatarItemOwned(item)) return avatarAchieved(item) ? '成就解锁' : '已拥有'
  return item.price ? `${item.price} 金币` : item.condition || '未解锁'
}
const avatarSourceText = (item) => {
  // 副行只说来源，右侧状态位再说拥有/价格，避免同一行出现两次「已拥有」
  if (avatarAchieved(item)) return '成就解锁'
  return item.price ? '金币购买' : `成就：${item.condition}`
}
const pickAvatarItem = (item) => {
  if (avatarItemOwned(item)) {
    draftAvatar.value = item.id
    return
  }
  uni.showToast({ title: item.price ? `未拥有 · ${item.price} 金币` : `成就解锁：${item.condition}`, icon: 'none' })
}
const buyAvatarItem = (item) => {
  if (userStore.coins < item.price) {
    poorToast(item.price)
    return
  }
  const res = userStore.buyAvatar(item.id)
  if (res.ok) {
    if (profileEditorOpen.value) draftAvatar.value = item.id
    uni.showToast({ title: `已获得 ${item.name}`, icon: 'none' })
  } else if (res.reason === 'poor') {
    poorToast(item.price)
  }
}
const useAvatarItem = (item) => {
  if (userStore.setAvatar(item.id)) uni.showToast({ title: `已换上 ${item.name}`, icon: 'none' })
}

// 编辑资料面板：昵称草稿与头像草稿，保存时一起落盘
const profileEditorOpen = ref(false)
const nickDraft = ref('')
const draftAvatar = ref('')
const nickError = ref('')
const nickCount = computed(() => Array.from(String(nickDraft.value || '').trim()).length)
const openProfileEditor = () => {
  if (profileEditorOpen.value) return
  nickDraft.value = userStore.nickname
  draftAvatar.value = userStore.avatar
  nickError.value = ''
  profileEditorOpen.value = true
  lockPageScroll()
}
const closeProfileEditor = () => {
  if (!profileEditorOpen.value) return
  profileEditorOpen.value = false
  unlockPageScroll()
}
const saveProfile = () => {
  const value = String(nickDraft.value || '').trim()
  const len = Array.from(value).length
  if (len < 1) {
    nickError.value = '昵称不能为空或纯空白'
    return
  }
  if (len > 12) {
    nickError.value = '昵称最多 12 个字符'
    return
  }
  nickError.value = ''
  const res = userStore.setNickname(value)
  if (!res.ok) {
    nickError.value = res.reason === 'long' ? '昵称最多 12 个字符' : '昵称不能为空或纯空白'
    return
  }
  userStore.setAvatar(draftAvatar.value)
  closeProfileEditor()
  uni.showToast({ title: '资料已保存', icon: 'none' })
}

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

// 已安装内容包版本：启动时由 main.js 读取本地标记，检查更新后刷新显示
const contentPackVersion = ref(getActiveContentVersion())

// 设置页手动检查：内容包与 APK 的结果提示由 updater 统一处理
const checkAppUpdate = async () => {
  if (!isUpdaterSupported()) {
    uni.showToast({ title: '仅 Android 客户端支持应用内更新', icon: 'none' })
    return
  }
  try {
    await checkForUpdates({ manual: true })
  } finally {
    contentPackVersion.value = getActiveContentVersion()
  }
}

const companionOwnedCount = computed(() => countOwnedCards(userStore.companionCards.owned))
const companionCardTotal = getCardPool().length
let pendingDecay = null
const captureSettle = (res) => {
  const result = (res && res.result) || {}
  if (result.decayed > 0) {
    pendingDecay = { dayDiff: result.dayDiff || 1, decayed: result.decayed, date: todayKey() }
  } else if (pendingDecay && pendingDecay.date !== todayKey()) {
    // 隔天结算为 0：昨天的提示作废，不能第二天还回放旧的离开天数
    pendingDecay = null
  }
}

// 伙伴详情走独立页面：页面级滚动，不再依赖弹层里的垂直 scroll-view
const openCompanion = () => {
  captureSettle(userStore.settleCompanion(todayKey(), hasComboMaster.value))
  let url = '/packageQuiz/companion/companion'
  if (pendingDecay && pendingDecay.date === todayKey()) {
    url += `?dd=${pendingDecay.dayDiff}&dc=${pendingDecay.decayed}`
  }
  pendingDecay = null
  uni.navigateTo({ url })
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
// P04：关于与更新半屏（诊断信息默认折叠）
const showAbout = ref(false)
const showDiagnostics = ref(false)
const openAbout = () => {
  if (showAbout.value) return
  showDiagnostics.value = false
  showAbout.value = true
  lockPageScroll()
}
const closeAbout = () => {
  if (!showAbout.value) return
  showAbout.value = false
  unlockPageScroll()
}
const copyDiagnostics = () => {
  const text = [
    `应用版本：v${appVersion}`,
    `题库哈希：${quizVersion.value || '待同步'}`,
    `内容包版本：${contentPackVersion.value || '包内资源'}`,
    `内容：知识卡 ${ATLAS_TOTAL} 张 · ${getCardPackGroups().length} 册`
  ].join('\n')
  uni.setClipboardData({
    data: text,
    success: () => uni.showToast({ title: '已复制诊断信息', icon: 'none' })
  })
}
const openUpdatePage = () => {
  closeAbout()
  uni.navigateTo({ url: '/pages/update/update' })
}

// 导入
const showImportPanel = ref(false)
const importText = ref('')
const importFileName = ref('')


// ==================== 账号同步（账号由管理员发放） ====================
// #ifdef H5 || MP-WEIXIN
const syncState = ref({ loggedIn: false, user: null, lastSyncAt: null, pending: [], lastError: null })
const syncHealth = computed(() => getCloudSyncHealth(syncState.value))
let unsubscribeSync = null

const account = ref('')
const password = ref('')
const formError = ref('')
const submitting = ref(false)
const fixingDate = ref(false)

// 防误触：只有本机存档日期确实晚于真实今天时才提示与提供入口
// dayTick 由跨天广播驱动，保证页面整夜挂着不重启时「今天」也会刷新
const dayTick = ref(0)
const onDayTick = () => {
  dayTick.value += 1
  // 跨天广播也可能跨周：刷新周常摘要
  store.refreshWeekly()
  weeklyTick.value += 1
}
onMounted(() => { uni.$on('ste:day-change', onDayTick) })
onUnmounted(() => { uni.$off('ste:day-change', onDayTick) })
const realTodayKey = computed(() => {
  dayTick.value
  return getLocalDateKey()
})
const futureStudyDate = computed(() => {
  const d = userStore.lastStudyDate
  return typeof d === 'string' && d > realTodayKey.value
})

// 本机备份概况与恢复（纯本机实现，不依赖账号 / 云端）
const backupInfo = ref(getLocalBackupInfo())
const storageDamaged = ref(hasLocalDamagedStorage())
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
    return '本机每天首次启动会自动备份一次。恢复只还原本机存档，不改账号绑定、不写云端；恢复前会先把当前存档另存一份回退点。'
  }
  if (backupInfo.value.reason === 'empty') {
    return '最近备份是空档（没有真实学习进度），已禁止恢复。本机会在有进度时重新生成有效备份；换机迁移请用下方「导入备份」选择存档文件。'
  }
  if (backupInfo.value.reason === 'foreign') return '该备份属于其他账号，跨账号恢复没有意义，已不提供入口。'
  return '该备份无法确认归属账号，登录状态下不提供恢复入口。'
})

const refreshBackupState = () => {
  backupInfo.value = getLocalBackupInfo()
  storageDamaged.value = hasLocalDamagedStorage()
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
    title: '从本机回退点恢复',
    content: `将用本机自动备份（${backupInfo.value.layers} 层）覆盖当前存档。\n这是本机回退点，不是导出的存档文件；换机迁移请用「导入备份」选择 .json 文件。\n恢复前会先把当前有效存档另存为回退点，只改本机，不写云端。是否继续？`,
    confirmText: '继续恢复',
    cancelText: '取消',
    success: (res) => {
      if (!res.confirm) return
      restoring.value = true
      let r
      try {
        r = restoreLocalBackup()
      } catch (e) {
        console.error('[Profile] 备份恢复异常', e)
        r = { success: false, error: describeCloudError(e) }
      }
      restoring.value = false
      refreshBackupState()
      if (!r.success) {
        if (r.reason === 'empty') {
          uni.showModal({ title: '备份为空，已拒绝恢复', content: r.error, showCancel: false })
        } else {
          uni.showToast({ title: r.error || '恢复失败', icon: 'none' })
        }
        return
      }
      if (!syncState.value.loggedIn) {
        uni.showToast({ title: '已从本机回退点恢复', icon: 'success' })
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
  if (!standalone) {
    syncState.value = getSyncState()
    unsubscribeSync = onSyncStateChange((s) => { syncState.value = s })
  }
  refreshBackupState()
  // #endif
  // 伙伴页点未拥有装扮时，回个人页直接打开金币商店
  uni.$on('ste:open-shop', openShop)
})

onUnmounted(() => {
  // #ifdef H5 || MP-WEIXIN
  if (unsubscribeSync) unsubscribeSync()
  // #endif
  uni.$off('ste:open-shop', openShop)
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
    // 生物/化学按「节」计，其余学科按「课」
    const unit = parsed.subjectId === 'biology' || parsed.subjectId === 'chemistry' ? '节' : '课'
    return {
      key: levelId,
      label: `${getSubjectLabel(parsed.subjectId || 'history')} · 第 ${chapter} ${unit}`,
      stars: item.stars || 0
    }
  })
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

const exportData = async () => {
  const result = await dataManager.exportToFile()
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
  importFileName.value = ''
  showImportPanel.value = true
}

// WebView 原生文件选择：不新增 Capacitor 插件，H5 / APK 内均可直接选 .json
const pickBackupFile = () => {
  // #ifdef H5
  try {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json,text/plain'
    // 部分 WebView 要求元素在文档中才能唤起选择器
    input.style.position = 'fixed'
    input.style.left = '-9999px'
    input.style.width = '1px'
    input.style.height = '1px'
    document.body.appendChild(input)
    const cleanup = () => {
      try { document.body.removeChild(input) } catch (e) { /* 已移除 */ }
    }
    input.onchange = () => {
      const file = input.files && input.files[0]
      if (!file) {
        cleanup()
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        importText.value = String(reader.result || '')
        importFileName.value = file.name
        cleanup()
        if (!importText.value.trim()) {
          uni.showModal({ title: '导入失败', content: '选中的文件内容为空', showCancel: false })
        }
      }
      reader.onerror = () => {
        cleanup()
        uni.showModal({ title: '导入失败', content: '读取文件失败，请重试或改用粘贴导入', showCancel: false })
      }
      reader.readAsText(file)
    }
    input.click()
  } catch (e) {
    uni.showToast({ title: '无法打开文件选择器，请改用粘贴导入', icon: 'none' })
  }
  // #endif
  // #ifndef H5
  uni.showToast({ title: '当前平台请粘贴 JSON 导入', icon: 'none' })
  // #endif
}

const summarizeImport = (data) => {
  const user = (data && data.user) || {}
  const game = (data && data.game) || {}
  const study = (data && data.study) || {}
  const answers = Math.max(
    Number(user.totalAnswered) || 0,
    Array.isArray(game.answerHistory) ? game.answerHistory.length : 0
  )
  const wrong = Array.isArray(game.wrongQuestions) ? game.wrongQuestions.length : 0
  const records = Array.isArray(study.bookStudyRecords) ? study.bookStudyRecords.length : 0
  const layers = ['user', 'study', 'game', 'settings'].filter((key) => data && data[key]).length
  return { layers, answers, wrong, records }
}

const doImport = (merge) => {
  if (!importText.value.trim()) {
    uni.showToast({ title: '请选择存档文件或粘贴备份数据', icon: 'none' })
    return
  }
  let data
  try {
    data = JSON.parse(importText.value.trim())
  } catch (e) {
    uni.showModal({ title: '导入失败', content: 'JSON 格式错误，无法解析该存档文件', showCancel: false })
    return
  }
  const summary = summarizeImport(data)
  if (summary.layers === 0) {
    uni.showModal({
      title: '导入失败',
      content: '文件里没有可识别的存档层（user / study / game / settings）',
      showCancel: false
    })
    return
  }
  // 上一个确认弹窗关闭后再弹结果，避免同帧连续 showModal 被吞掉
  const showResult = (title, content) => {
    setTimeout(() => uni.showModal({ title, content, showCancel: false }), 80)
  }
  uni.showModal({
    title: merge ? '确认合并导入' : '确认覆盖导入',
    content: (merge ? '合并模式：保留本地数据，导入数据补充' : '覆盖模式：将完全替换当前所有数据') +
      `\n导入档包含：${summary.layers} 层 · 答题 ${summary.answers} 条 · 错题 ${summary.wrong} 条 · 学习记录 ${summary.records} 条`,
    success: (res) => {
      if (!res.confirm) return
      const result = dataManager.importFromData(data, { merge })
      if (result.success) {
        // 重新加载所有 store
        store.loadFromStorage()
        userStore.loadFromStorage()
        showImportPanel.value = false
        showResult(
          '导入成功',
          `已${merge ? '合并' : '覆盖'}导入 ${summary.layers} 层存档\n答题 ${summary.answers} 条 · 错题 ${summary.wrong} 条 · 学习记录 ${summary.records} 条\n请重启应用以完全生效。`
        )
      } else {
        showResult('导入失败', result.error || '未知错误')
      }
    }
  })
}

const showDataStats = () => {
  recordEvent('profile', 'stats')
  uni.navigateTo({ url: '/packageQuiz/learning-report/learning-report' })
}
</script>

<style lang="scss" scoped>
.profile { min-height: calc(100 * var(--vh1)); background: $c-page; padding-bottom: $spr-64; }

/* P01：头部压缩，头像 68px 左上，信息右侧，编辑入口右上；底部留出称号卡 16px 重叠位 */
.user-card {
  background: $c-brand;
  padding: 16px 16px 28px; text-align: left; color: $c-white;
  border-radius: 0 0 $r-lg $r-lg;
}
.user-head { display: flex; align-items: flex-start; gap: 12px; }
.user-info { flex: 1; min-width: 0; }
.user-name-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.user-meta-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 2px; }
.avatar-frame { flex: none; }
.avatar {
  position: relative;
  width: 68px;
  height: 68px;
  box-sizing: border-box;
  border: 2px solid rgba(255, 255, 255, 0.5);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  overflow: hidden;
}
/* 等级头像框：8 档纯 CSS 外环，不引入图片；未到 Lv4 时不加档位 class */
.avatar-frame {
  display: inline-flex;
  padding: 2px;
  border: 2px solid transparent;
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
.user-name { font-size: 20px; line-height: 27px; font-weight: bold; display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.user-level { font-size: 15px; line-height: 21px; color: $c-white; display: block; font-weight: bold; }
.user-badge { font-size: 13px; line-height: 18px; color: $c-white; display: inline-block; }
.user-collection-badges { display: flex; flex-wrap: wrap; margin-top: 6px; }
.user-collection-badge {
  font-size: 12px; line-height: 16px; color: $c-white;
  padding: 3px 10px; margin: 2px 4px 2px 0;
  border-radius: $rr-pill;
  background: rgba(255, 255, 255, 0.18);
}
.profile-edit-entry {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  min-height: 32px; font-size: 13px; line-height: 18px; color: #fff;
  padding: 0 12px;
  border: 1px solid rgba(255, 255, 255, 0.44); border-radius: $rr-pill;
  background: rgba(255, 255, 255, 0.12);
}
/* 编辑资料：底部面板，头像网格只在打开时挂载图片 */
.profile-editor-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(20, 18, 40, 0.55); z-index: 1000;
  display: flex; align-items: flex-end;
  overflow: hidden; overscroll-behavior: none;
}
.profile-editor {
  width: 100%; max-height: calc(84 * var(--vh1)); box-sizing: border-box;
  background: $c-surface; border-radius: $r-sheet $r-sheet 0 0;
  /* 底部留出 tabbar 高度，否则「取消/保存」会被底栏盖住 */
  padding: $spr-32 $spr-32 calc(120rpx + env(safe-area-inset-bottom));
  display: flex; flex-direction: column;
}
.profile-editor-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: $spr-24; }
.profile-editor-title { font-size: $fsr-32; font-weight: bold; color: $c-gray-900; }
.profile-editor-close {
  display: flex; align-items: center; justify-content: center;
  min-width: 80rpx; min-height: 80rpx; margin: -16rpx -12rpx -16rpx 0;
  box-sizing: border-box; padding: 4rpx 12rpx;
  font-size: $fsr-32; color: $c-ink-3;
}
.profile-nick-row { display: flex; align-items: center; background: $c-bg; border-radius: $rr-card; padding: 0 $spr-16; }
.profile-nick-label { font-size: $fsr-28; color: $c-ink-2; margin-right: $spr-16; }
.profile-nick-input { flex: 1; height: 84rpx; font-size: $fsr-28; color: $c-gray-900; }
.profile-nick-ph { color: $c-ink-3; }
.profile-nick-count { font-size: $fsr-24; color: $c-ink-3; }
.profile-nick-error { font-size: $fsr-24; color: #d1495b; margin-top: 8rpx; }
/* scroll-view 必须给确定高度才会滚动，同时保证底部按钮不被挤出面板 */
.profile-avatar-scroll { height: calc(46 * var(--vh1)); margin-top: $spr-24; }
.profile-avatar-group { margin-bottom: $spr-24; }
.profile-avatar-group-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 12rpx; }
.profile-avatar-group-title { font-size: $fsr-28; font-weight: bold; color: $c-gray-900; }
.profile-avatar-group-sub { font-size: 24rpx; color: $c-ink-3; }
.profile-avatar-grid { display: flex; flex-wrap: wrap; gap: 12rpx; }
.profile-avatar-cell {
  position: relative; width: calc((100% - 36rpx) / 4); box-sizing: border-box;
  padding: 10rpx 6rpx 8rpx; border-radius: 16rpx; background: $c-bg;
  border: 3rpx solid transparent; display: flex; flex-direction: column; align-items: center;
}
.profile-avatar-cell.active { border-color: $c-brand-ink; background: $c-brand-soft; }
.profile-avatar-cell.locked { opacity: 0.62; }
.profile-avatar-img { width: 88rpx; height: 88rpx; border-radius: 50%; display: block; margin-bottom: 6rpx; }
.profile-avatar-name { font-size: 24rpx; color: $c-gray-900; line-height: 1.2; }
.profile-avatar-state { font-size: 24rpx; color: $c-ink-3; line-height: 1.3; margin-top: 2rpx; }
.profile-avatar-badge {
  position: absolute; top: 4rpx; right: 4rpx; font-size: 24rpx;
  color: $c-white; background: #b98b5e; border-radius: 8rpx; padding: 1rpx 6rpx;
}
.profile-avatar-reset {
  margin: $spr-8 0 $spr-24; height: 76rpx; border-radius: $rr-card;
  display: flex; align-items: center; justify-content: center;
  font-size: $fsr-24; color: $c-ink-2; background: $c-bg; border: 3rpx solid transparent;
}
.profile-avatar-reset.active { border-color: $c-brand-ink; color: $c-brand-ink; }
.profile-editor-actions { display: flex; gap: $spr-24; margin-top: $spr-16; }
.profile-editor-cancel, .profile-editor-save {
  flex: 1; height: 84rpx; border-radius: $rr-pill;
  display: flex; align-items: center; justify-content: center; font-size: $fsr-28;
}
.profile-editor-cancel { background: $c-bg; color: $c-ink-2; }
.profile-editor-save { background: $c-brand; color: $c-white; font-weight: bold; }
.exp-section { margin-top: 6px; }
.exp-bar { height: 6px; background: rgba(255,255,255,0.3); border-radius: $rr-pill; overflow: hidden; margin-bottom: 3px; }
.exp-fill { height: 100%; background: #fff; border-radius: $rr-pill; transition: width $motion-slow ease; }
.exp-text { font-size: 12px; line-height: 16px; color: rgba(255, 255, 255, 0.92); }

/* P01：称号卡上移，与头部底部重叠 16px，减少独立行 */
.title-card {
  position: relative; z-index: 2;
  background: $c-surface; margin: -16px 16px 12px; padding: 12px 14px;
  border-radius: $r-lg; box-shadow: $shadow-token;
}
.title-head { display: flex; align-items: center; justify-content: space-between; min-height: 20px; }
.title-switch { font-size: 12px; line-height: 18px; color: #596173; }
.title-main { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 2px; }
.title-name-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.title-flag {
  font-size: 11px; line-height: 16px; color: $c-gold-ink; background: $c-gold-soft;
  border-radius: $rr-pill; padding: 1px 8px; flex: none;
}
.title-name { font-size: 20px; line-height: 26px; font-weight: bold; color: $c-brand-ink; }
.title-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 1px; min-width: 0; }
.title-book { font-size: 13px; line-height: 18px; color: #596173; }
.title-stars { font-size: 12px; line-height: 16px; color: $c-ink-3; }

/* 称号半屏：30 枚两列，内部滚动 */
.title-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.45); z-index: 1000;
  display: flex; align-items: flex-end;
}
.title-sheet {
  width: 100%; max-height: calc(70 * var(--vh1)); background: $c-surface;
  border-radius: $r-sheet $r-sheet 0 0; display: flex; flex-direction: column;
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
  flex: 1 1 auto; min-height: 0; height: calc(52 * var(--vh1));
  overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;
  padding: 0 $spr-24 $spr-24; box-sizing: border-box;
}
.ts-group { margin-bottom: $spr-16; }
.ts-group-title { display: block; font-size: 24rpx; font-weight: 600; color: $c-ink; margin: 8rpx 8rpx 10rpx; }
.ts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12rpx; }
.ts-item {
  min-height: 44px; box-sizing: border-box; padding: 8px 12px;
  border: 1rpx solid $c-gray-200; border-radius: $r-card; background: $c-surface-2;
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
  background: $c-surface; margin: 0 16px 12px; padding: 12px 16px;
  border-radius: $r-lg; box-shadow: $shadow-token;
}
.resource-item { display: flex; align-items: baseline; gap: 6rpx; }
.resource-icon { font-size: 20px; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; color: $c-gold-ink; align-self: center; }
.resource-icon-star { color: $c-warning; }
.resource-value {
  font-size: 20px; font-weight: bold; color: $c-ink;
  font-variant-numeric: tabular-nums; line-height: 1.1;
}
.resource-label { font-size: 13px; color: #596173; }
.resource-divider { width: 1px; height: 18px; background: #E9ECF2; }

/* 金币商店：个人页入口卡 */
.shop-entry {
  display: flex; align-items: center;
  background: $c-surface; margin: 0 16px 12px; padding: 14px 16px;
  border-radius: $r-lg; box-shadow: $shadow-token;
}
.shop-entry-icon { font-size: 24px; margin-right: 12px; }
.shop-entry-info { flex: 1; min-width: 0; }
.shop-entry-title { margin-bottom: 4px; }
.shop-entry-sub { display: block; font-size: 13px; color: #596173; line-height: 1.45; }
.shop-entry-coins { flex: none; margin-left: 8px; font-size: 13px; color: $c-warning-text; }
.shop-entry-arrow { flex: none; margin-left: 8px; font-size: 17px; color: #6B7280; }

/* 金币商店：独立展示层 */
.shop-layer-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5); z-index: 1000;
  display: flex; align-items: flex-end;
  overflow: hidden; overscroll-behavior: none;
}
.shop-layer {
  position: relative; overflow: hidden;
  width: 100%; max-height: calc(94 * var(--vh1)); min-height: 0; background: $c-surface;
  border-radius: $r-sheet $r-sheet 0 0; display: flex; flex-direction: column;
}
.shop-layer-head {
  display: flex; align-items: center;
  padding: 12px 12px 12px 16px; border-bottom: 1rpx solid $c-gray-100;
}
.shop-layer-title { flex: 1; font-size: 17px; font-weight: bold; color: $c-gray-900; }
/* S03：金币图标 + 千分位余额 + 「获取」文字按钮；与关闭按钮至少 24px 间距 */
.shop-balance {
  flex: none; display: flex; align-items: center; gap: 4px;
  min-height: 44px; margin-right: 24px; padding: 0 4px;
  color: $c-warning-text; font-size: 15px; font-weight: bold;
}
.shop-balance-icon { width: 18px; height: 18px; flex: none; color: #B4762A; }
.shop-balance-num { line-height: 1.2; font-variant-numeric: tabular-nums; }
.shop-balance-get { margin-left: 4px; color: $c-brand-ink; font-size: 13px; font-weight: bold; }
.shop-balance.is-open .shop-balance-get { text-decoration: underline; }
.shop-layer-close {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px; flex: none;
  font-size: 18px; color: $c-gray-400;
}
/* S03：获取途径内联展开面板 */
.shop-earn-panel {
  flex: none; margin: 8px 16px 4px; padding: 10px 12px;
  border-radius: $r-card; background: $c-brand-soft;
  display: flex; flex-direction: column; gap: 3px;
}
.shop-earn-title { font-size: 13px; line-height: 18px; font-weight: bold; color: $c-brand-ink; }
.shop-earn-line { font-size: 12px; line-height: 17px; color: $c-ink-2; }
.shop-earn-actions { display: flex; align-items: center; justify-content: space-between; margin-top: 2px; }
.shop-earn-go { min-height: 40px; display: inline-flex; align-items: center; color: $c-brand-ink; font-size: 13px; font-weight: bold; }
.shop-earn-close { min-height: 40px; display: inline-flex; align-items: center; padding: 0 8px; color: $c-ink-3; font-size: 12px; }
/* S02：吸顶四段页签（徽章 / 头像 / 伙伴单品 / 主题） */
.shop-tabs {
  flex: none; display: flex; align-items: center; gap: 8px;
  padding: 8px 16px; background: $c-surface; border-bottom: 1px solid #E9ECF2;
}
.shop-tab {
  flex: 1; min-height: 36px; padding: 0 6px; border-radius: 999px;
  display: flex; align-items: center; justify-content: center;
  background: $c-surface-2; color: $c-gray-600; font-size: 14px; font-weight: 600; white-space: nowrap;
}
.shop-tab.is-active { background: $c-brand-soft; color: $c-brand-ink; font-weight: 700; }
/* 垂直滚动契约：外层给确定高度，不能再叠 flex:1；内层两层显式 100% 才有滚动范围 */
.shop-layer-scroll {
  flex: none; height: calc(74 * var(--vh1));
  padding: $spr-8 $spr-24 $spr-32; box-sizing: border-box;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.shop-layer.has-earn .shop-layer-scroll,
.shop-layer.has-earn .shop-partner-view { height: calc(62 * var(--vh1)); }
/* #ifdef H5 */
.shop-layer-scroll :deep(.uni-scroll-view) {
  height: 100%;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
/* #endif */

.shop-group { padding: 4rpx 0 8rpx; }
/* 伙伴单品子视图：与商品总览的滚动区同高，内部由 PartnerWardrobe 独占滚动 */
.shop-partner-view {
  flex: none; height: calc(74 * var(--vh1)); padding: 8rpx 12rpx 0; box-sizing: border-box;
  overflow: hidden;
}
/* S02：旅程藏品独立成组，与购买组视觉分隔 */
.shop-group-collectibles {
  margin-top: 12px; padding-top: 12px; border-top: 1px solid #E9ECF2;
}
/* S04：可重复购买商品数量确认层（局部遮罩，只覆盖商店层） */
.shop-qty-mask {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0; z-index: 40;
  background: rgba(15, 20, 35, .42);
  display: flex; align-items: flex-end;
  border-radius: $r-sheet $r-sheet 0 0;
}
.shop-qty-panel {
  width: 100%; max-height: 86%; overflow-y: auto;
  background: $c-surface; border-radius: $r-sheet $r-sheet 0 0;
  padding: 16px 18px calc(16px + env(safe-area-inset-bottom));
  box-shadow: 0 -12px 36px rgba(15, 20, 35, .18);
  display: flex; flex-direction: column;
}
.shop-qty-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.shop-qty-title { flex: 1; min-width: 0; font-size: 17px; line-height: 24px; font-weight: bold; color: $c-ink; }
.shop-qty-close {
  width: 44px; height: 44px; flex: none; display: flex; align-items: center; justify-content: center;
  color: $c-gray-400; font-size: 18px;
}
.shop-qty-unit { margin-top: 4px; font-size: 13px; line-height: 18px; color: #596173; }
.shop-qty-stepper {
  margin: 16px auto 12px; display: flex; align-items: center; gap: 18px;
}
.shop-qty-step {
  width: 44px; height: 44px; border-radius: 999px; border: 1px solid #E9ECF2;
  display: flex; align-items: center; justify-content: center;
  background: $c-surface-2; color: $c-ink; font-size: 20px; font-weight: bold;
}
.shop-qty-step.is-disabled { color: #B6BAC4; }
.shop-qty-num { min-width: 48px; text-align: center; font-size: 20px; line-height: 28px; font-weight: bold; color: $c-ink; font-variant-numeric: tabular-nums; }
.shop-qty-quick { display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 14px; }
.shop-qty-chip {
  min-width: 52px; min-height: 36px; padding: 0 12px; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid #E9ECF2; background: #fff; color: #596173; font-size: 13px;
}
.shop-qty-chip.is-active { background: $c-brand-soft; border-color: rgba(90, 103, 216, .28); color: $c-brand-ink; font-weight: bold; }
.shop-qty-summary {
  display: flex; align-items: baseline; justify-content: space-between;
  padding: 10px 12px; border-radius: $r-card; background: $c-surface-2;
}
.shop-qty-summary-label { font-size: 13px; color: #596173; }
.shop-qty-summary-total { font-size: 17px; font-weight: bold; color: $c-warning-text; font-variant-numeric: tabular-nums; }
.shop-qty-short { margin-top: 8px; font-size: 13px; line-height: 18px; color: #B45309; font-weight: 600; }
.shop-qty-balance { margin-top: 8px; font-size: 13px; line-height: 18px; color: #596173; }
.shop-qty-actions { display: flex; align-items: center; gap: 10px; margin-top: 14px; }
.shop-qty-btn {
  flex: 1; min-height: 44px; border-radius: 999px;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: bold;
}
.shop-qty-btn.is-ghost { background: $c-surface-2; color: #596173; }
.shop-qty-btn.is-primary { background: $c-brand; color: #fff; }
.shop-qty-btn.is-disabled { background: #F2F4F8; color: #596173; opacity: 1; }
.shop-partner-entry {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 10px; box-sizing: border-box;
  background: $c-surface-2; border-radius: $r-card;
}
.shop-partner-entry-icon {
  width: 64rpx; height: 64rpx; flex: none; border-radius: $rr-16;
  display: flex; align-items: center; justify-content: center;
  background: $c-brand-soft; font-size: 30rpx;
}
.shop-partner-entry-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2rpx; }
.shop-partner-entry-title { font-size: 26rpx; font-weight: bold; color: $c-ink; }
.shop-partner-entry-sub { font-size: 24rpx; color: $c-ink-3; line-height: 1.35; }
.shop-partner-entry-btn {
  flex: none; min-height: 44px; padding: 0 12rpx; display: flex; align-items: center;
  color: $c-brand-ink; font-size: 24rpx; font-weight: bold; white-space: nowrap;
}
/* 伙伴单品按槽位分组：组内再列单品，避免 72 行平铺 */
.shop-slot-group { margin-top: 10rpx; }
.shop-slot-group:first-child { margin-top: 0; }
.shop-slot-head { display: flex; align-items: baseline; justify-content: space-between; padding: 0 4rpx; margin-bottom: 4rpx; }
.shop-slot-name { font-size: $fsr-24; font-weight: bold; color: $c-ink-2; }
.shop-slot-meta { font-size: 24rpx; color: $c-ink-3; }
.shop-group-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8rpx; }
.shop-group-title { font-size: 26rpx; font-weight: bold; color: $c-ink; }
.shop-group-meta { font-size: 24rpx; color: $c-ink-3; }

/* 商品行：图标 + 名称/来源 + 单一动作按钮；价格与购买动作合并，不再左右重复 */
.shop-list { display: flex; flex-direction: column; gap: 8px; }
.shop-row {
  display: flex; align-items: center; gap: 10px;
  min-height: 64px; padding: 8px 10px; box-sizing: border-box;
  background: $c-surface-2; border-radius: $r-card;
}
.shop-row-thumb {
  width: 32px; height: 32px; flex: none;
  display: flex; align-items: center; justify-content: center;
}
.shop-row-emoji { font-size: 20px; line-height: 1; }
.shop-row-img { width: 32px; height: 32px; }
/* 个人头像商品缩略图：圆形裁切，图片走运行时路径 */
.avatar-thumb { overflow: hidden; border-radius: 50%; }
.avatar-thumb-img { width: 56rpx; height: 56rpx; display: block; }

/* 旅程藏品：只看收录状态，无购买入口 */
.collect-list { display: flex; flex-direction: column; gap: $spr-8; }
.collect-item {
  display: flex; align-items: center; gap: $spr-16;
  padding: 10rpx $spr-16; box-sizing: border-box;
  background: $c-surface-2; border-radius: $rr-16;
  opacity: .62;
}
.collect-item.owned { opacity: 1; }
.collect-icon { font-size: 34rpx; line-height: 1; flex: none; }
.collect-info { display: flex; flex-direction: column; gap: 2rpx; }
.collect-name { font-size: 26rpx; font-weight: bold; color: $c-ink-2; }
.collect-desc { font-size: 24rpx; color: $c-ink-3; }
/* 伙伴单品缩略图：只显示该件在画布上的裁剪区，不合成全身 */
.layer-thumb { position: relative; overflow: hidden; border-radius: 8rpx; background: $c-brand-soft; }
.layer-thumb-img { position: absolute; display: block; }
.layer-thumb-fill { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; }
.layer-swatch { width: 100%; height: 100%; }
.shop-row-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.shop-row-name { font-size: 15px; line-height: 20px; font-weight: bold; color: $c-ink; }
.shop-row-sub {
  font-size: 12px; color: #596173; line-height: 16px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.shop-row-earn { display: inline-block; margin-top: 2px; font-size: 12px; line-height: 16px; font-weight: bold; color: $c-brand-ink; }
.shop-row-price { display: none; }
.shop-row-owned { display: none; }

/* S01：可购买 = 琥珀按钮含价格；不足 = 白底 + #D8DCE5 描边 + #596173 文字（对比 ≥4.5:1）；已拥有 = 浅紫「使用中」 */
.shop-btn {
  display: inline-flex; align-items: center; justify-content: center;
  min-height: 44px; padding: 0 12px; border-radius: $rr-pill;
  border: 1px solid transparent;
  background: $c-gold-soft; flex: none; box-sizing: border-box;
}
.shop-btn.is-owned { background: $c-brand-soft; border-color: rgba(90, 103, 216, 0.16); }
.shop-btn.is-active { background: #ecfdf5; border-color: rgba(4, 120, 87, 0.18); }
.shop-btn.is-poor { background: #fff; border-color: #D8DCE5; }
.shop-btn-state { font-size: 13px; font-weight: bold; color: #B45309; line-height: 1.2; white-space: nowrap; }
.shop-btn.is-poor .shop-btn-state { color: #596173; font-weight: 600; }
.shop-btn.is-owned .shop-btn-state { color: $c-brand-ink; }
.shop-btn.is-active .shop-btn-state { color: #047857; }

/* 学习伙伴：入口卡 */
.companion-card {
  display: flex; align-items: center;
  background: $c-surface; margin: 0 16px 12px; padding: 14px 16px;
  border-radius: $r-lg; box-shadow: $shadow-token;
}
/* 圆形头像自带浅色底与裁剪，外层只保留展示位尺寸 */
.companion-entry-avatar {
  width: 44px; height: 64px;
  display: flex; align-items: center; justify-content: center;
  margin-right: $spr-24; background: transparent;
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

/* 学习伙伴详情已迁移到 /packageQuiz/companion/companion（页面级滚动） */

.settings-card {
  background: $c-surface; margin: 0 16px 12px; padding: 14px 16px;
  border-radius: $r-lg; box-shadow: $shadow-token;
}
.card-title { font-size: 17px; line-height: 24px; font-weight: bold; color: $c-ink; margin-bottom: 10px; display: block; }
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
  background: $c-surface; border-color: $c-brand-ink;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
.theme-seg-icon { font-size: 18px; line-height: 1.2; }
.theme-seg-text { font-size: $fs-12; color: $c-ink-2; }
.theme-seg-item.on .theme-seg-text { color: $c-brand-ink; font-weight: bold; }
/* 声音卡：两条独立音量滑杆 */
.sfx-row { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
.sfx-label { width: 56px; flex: none; font-size: 26rpx; color: $c-ink-2; }
.sfx-slider { flex: 1; margin: 0 6px; }
.sfx-value { width: 48px; flex: none; text-align: right; font-size: $fsr-24; color: $c-gray-500; }
.sfx-hint { display: block; margin: 12px 0 0; font-size: $fsr-24; color: $c-gray-500; }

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
.radio-item.active { background: $c-brand; border-color: $c-brand-ink; color: $c-white; }
.checkbox-row { display: flex; align-items: center; gap: $spr-24; }
.checkbox-icon { font-size: $fsr-32; }
.checkbox-text { font-size: $fsr-28; color: $c-gray-900; }
.setting-hint { font-size: $fsr-24; color: $c-gray-500; margin-left: 44rpx; }

.menu-section {
  background: $c-surface; margin: 0 16px 12px; padding: 12px 14px;
  border-radius: $r-lg; box-shadow: $shadow-token;
}
.section-title { font-size: 17px; line-height: 24px; font-weight: bold; color: $c-gray-900; margin-bottom: 6px; display: block; }
/* P03：行高 60–64px、标题 16px、辅助值 13px；分隔线左缩进 72px；禁用行不再整行 0.4 */
.menu-item {
  display: flex; align-items: center; padding: 8px 0; min-height: 60px; box-sizing: border-box;
  border-bottom: none; position: relative;
}
.menu-item::after {
  content: ''; position: absolute; left: 72px; right: 0; bottom: 0;
  height: 1px; background: $c-gray-100;
}
.menu-item:last-child::after { display: none; }
.menu-item.disabled { opacity: 1; }
.menu-item.disabled .menu-text,
.menu-item.disabled .menu-arrow { color: #9AA0A6; }
.menu-item.disabled .menu-icon-text { filter: grayscale(1); opacity: .55; }
/* X03：emoji / 定制图标统一 24×24 居中槽位、无底色；P03 统一品牌灰 */
.menu-icon-text {
  display: inline-flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; font-size: 18px; line-height: 24px;
  margin-right: 14px; flex: none; text-align: center; color: #596173;
}
.menu-text { flex: 1; font-size: 16px; line-height: 22px; color: $c-gray-900; }
.menu-badge {
  background: $c-error-text; color: $c-surface; font-size: 13px; line-height: 20px;
  padding: 1px 8px; border-radius: $rr-pill; margin-right: 8px; white-space: nowrap;
}
.menu-badge.is-neutral { background: #EEF0F4; color: #6B7280; }
/* P02：进度型角标统一浅紫底深紫字，不再与操作提醒共用红色/实心蓝 */
.atlas-badge { background: $c-brand-soft; color: $c-brand-ink; }
.menu-arrow { font-size: 17px; color: #6B7280; }
.menu-reason { font-size: 13px; line-height: 18px; color: #9AA0A6; margin-right: 8px; white-space: nowrap; }
.menu-about-version { font-size: 13px; line-height: 18px; color: #596173; margin-right: 8px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.about-entry-card { padding: 4px 14px; }
.about-entry { padding: 0; min-height: 60px; }
.about-entry::after { display: none; }

.about-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: $spr-16 0; border-bottom: 1rpx solid $c-gray-100;
}
.about-row:last-of-type { border-bottom: none; }
.about-label { font-size: $fsr-28; color: $c-gray-500; }
.about-value { font-size: $fsr-28; color: $c-gray-900; font-weight: bold; }
/* 曲目署名较长：标签与值上下排列，避免小屏被挤成一行截断 */
.about-row-col { flex-direction: column; align-items: flex-start; gap: $spr-8; }
.about-row-col .about-value { line-height: 1.5; }
/* P04：关于与更新半屏；诊断信息默认折叠、等宽 12px、可复制 */
.about-mask { z-index: 1500; }
.about-sheet {
  max-height: calc(86 * var(--vh1)); border-radius: $r-sheet $r-sheet 0 0;
  display: flex; flex-direction: column;
}
.about-sheet .popup-header { padding: 14px 16px; flex: none; }
.about-sheet .close-btn {
  min-width: 44px; min-height: 44px; display: flex; align-items: center; justify-content: center;
}
.about-sheet-body { padding: 0 16px calc(16px + env(safe-area-inset-bottom)); overflow-y: auto; }
.about-hero {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px;
  padding: 12px 0 10px;
}
.about-hero-name { font-size: 18px; line-height: 26px; font-weight: bold; color: $c-ink; }
.about-hero-version { font-size: 14px; line-height: 20px; font-weight: bold; color: #596173; font-variant-numeric: tabular-nums; }
.about-sheet .about-row { padding: 10px 0; gap: 12px; }
.about-sheet .about-label { font-size: 14px; line-height: 20px; color: #596173; flex: none; }
.about-sheet .about-value { font-size: 14px; line-height: 20px; color: $c-ink; font-weight: 600; text-align: right; }
.about-sheet .about-row-col { align-items: flex-start; gap: 4px; }
.about-sheet .about-row-col .about-value { text-align: left; font-weight: 500; line-height: 1.5; }
.diag-head {
  display: flex; align-items: center; justify-content: space-between;
  min-height: 44px; margin-top: 8px; border-top: 1px solid $c-gray-100;
}
.diag-head-title { font-size: 14px; line-height: 20px; color: #596173; }
.diag-head-link { font-size: 13px; line-height: 18px; color: $c-brand-ink; font-weight: 600; }
.diag-body {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px;
  padding: 10px 12px; border-radius: 10px; background: #F7F8FC;
}
.diag-mono {
  display: block; width: 100%; font-family: "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace;
  font-size: 12px; line-height: 18px; color: #596173; word-break: break-all;
}
.diag-copy {
  display: inline-flex; align-items: center; min-height: 44px; margin-top: 2px;
  color: $c-brand-ink; font-size: 13px; font-weight: 600;
}
.about-actions { margin-top: 12px; }
.about-update-btn {
  min-height: 44px; border-radius: $r-card; border: 1px solid #E9ECF2; background: $c-surface;
  display: flex; align-items: center; justify-content: center;
  color: $c-brand-ink; font-size: 14px; font-weight: 600;
}
.about-update-note { display: block; margin-top: 6px; font-size: 12px; line-height: 17px; color: #596173; }

/* 弹窗 */
.popup-mask { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); z-index: 999; }
.popup-bottom {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: $c-surface; border-radius: $rr-32 $rr-32 0 0;
  max-height: calc(80 * var(--vh1));
}
.popup-header {
  display: flex; align-items: center; padding: $spr-32;
  border-bottom: 1rpx solid $c-gray-100;
}
.popup-title { flex: 1; font-size: $fsr-32; font-weight: bold; color: $c-gray-900; }
.practice-btn {
  display: inline-flex; align-items: center;
  min-height: 44px; margin: -12px $spr-24 -12px 0;
  color: $c-brand-ink; font-size: $fsr-28;
}
.wrong-rule-tip {
  display: block;
  padding: $spr-16 $spr-32 0;
  font-size: $fsr-24;
  color: $c-gray-500;
  line-height: 1.5;
}
.wb-counts {
  display: flex;
  gap: $spr-16;
  padding: $spr-16 $spr-32 0;
}
.wb-count {
  flex: 1;
  padding: $spr-16 $spr-8;
  text-align: center;
  border-radius: $r-12;
  background: $c-gray-50;
  font-size: $fsr-24;
  color: $c-gray-600;
}
.wb-count.stubborn { color: $c-error-text; }
/* 错题重练卷入口条：固定 52px，弹窗 80% 画布高不变，滚动区让出这段高度 */
.retry-paper-entry {
  display: flex; align-items: center;
  height: 52px; box-sizing: border-box;
  margin: $spr-24 $spr-32 0; padding: 0 $spr-24;
  background: $c-brand-soft; border-radius: $rr-24;
}
.retry-paper-entry.disabled { opacity: 0.55; }
.retry-paper-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.retry-paper-title { font-size: $fsr-28; font-weight: bold; color: $c-brand-ink; line-height: 1.25; }
.retry-paper-desc { font-size: $fsr-24; color: $c-gray-500; line-height: 1.3; }
.retry-paper-count { font-size: $fsr-24; color: $c-brand-ink; margin-left: $spr-16; }
.retry-paper-arrow { font-size: $fsr-32; color: $c-brand-ink; margin-left: $spr-8; }
.close-btn {
  display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px;
  font-size: $fsr-32; color: $c-gray-500;
}
.wrong-scroll { max-height: calc(calc(60 * var(--vh1)) - 52px); padding: $spr-24; }
/* 我的摘录 */
.notes-scroll { max-height: calc(calc(80 * var(--vh1)) - 100rpx); padding: 0 $spr-24 $spr-24; box-sizing: border-box; }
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
.wrong-type-tag.choice { background: $c-brand-soft; color: $c-brand-ink; }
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
.cause-dist-label { font-size: $fsr-24; font-weight: bold; color: $c-brand-ink; }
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
  font-size: $fsr-24; font-weight: bold; color: $c-brand-ink;
}

/* 导入 */
.import-content { padding: $spr-24; }
.import-file-row {
  display: flex; align-items: center; gap: $spr-16;
  padding: $spr-16 $spr-24; border: 1rpx dashed $c-brand;
  border-radius: $rr-24; margin-bottom: $spr-16;
}
.import-file-btn { font-size: $fsr-28; color: $c-brand; }
.import-file-name { flex: 1; font-size: $fsr-24; color: $c-gray-500; text-align: right; word-break: break-all; }
.import-or { display: block; font-size: $fsr-24; color: $c-gray-500; margin-bottom: $spr-16; }
.import-textarea {
  width: 100%; height: 300rpx; border: 1rpx solid $c-gray-300;
  border-radius: $rr-24; padding: $spr-16; font-size: $fsr-24;
  box-sizing: border-box;
}
.import-btns { display: flex; gap: $spr-24; margin-top: $spr-24; }
.import-btn { flex: 1; text-align: center; padding: $spr-24; border-radius: $rr-24; font-size: $fsr-28; }
.import-btn.merge { background: $c-brand; color: $c-white; }
.import-btn.replace { background: $c-error-text; color: $c-surface; }

/* 云同步 */
.cloud-login { display: flex; flex-direction: column; gap: $spr-40; }
.cloud-hint { font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.cloud-experimental { display: block; font-size: $fsr-24; color: $c-warning-text; line-height: 1.5; }
.cloud-health-detail { display: block; font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; }
.cloud-tone-ok { color: $c-success-text; }
.cloud-tone-warning { color: $c-warning-text; }
.cloud-tone-danger { color: $c-warning-text; }
.cloud-tone-muted { color: $c-gray-500; }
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
.backup-scope-hint { display: block; font-size: $fsr-24; color: $c-gray-500; line-height: 1.5; margin-top: $spr-8; }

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
