<template>
    <div>
        <router-view
            v-if="$route.name === 'communityRanking'"
            class="router-view"
            @back="closeCommunitySubpage"
        />
        <router-view
            v-else-if="$route.name === 'communityReview'"
            class="router-view"
            :review="creationReview"
            @back="closeCommunitySubpage"
            @retry="retryCreateCommunity"
        />
        <router-view
            v-else-if="isOrganizationBoardRoute"
            :key="$route.name"
            class="router-view"
            :organization="organizationInfo"
            :refresh-organization="loadOrganizationInfo"
            @back="closeCommunitySubpage"
            @apply-live="openLiveApplication"
            @open-live-join="openLiveJoin"
            @open-assessment="openBoardAssessment"
            @open-council="openCouncilCommunities"
            @open-community="openSubordinateCommunity"
        />
        <router-view
            v-else-if="$route.meta.organizationBrowseReturnRoute"
            :key="$route.path"
            class="router-view"
            :cached-council="selectedCouncilMember"
            @back="closeOrganizationBrowse"
            @open-community="openSubordinateCommunity"
            @open-live-join="openLiveJoin"
        />
        <router-view
            v-else-if="isLiveApplicationRoute"
            class="router-view"
            :realname-qr="communityInfo && communityInfo.realname_qr"
            @back="closeLiveApplication"
        />
        <router-view
            v-else-if="$route.name === 'communityNewMembers'"
            class="router-view"
            @refresh-community="loadCommunityInfo"
            @back="closeCommunitySubpage('communityMine')"
        />
        <router-view
            v-else-if="$route.meta.assessmentReturnRoute"
            :key="$route.name"
            class="router-view"
            @back="closeCommunitySubpage($route.meta.assessmentReturnRoute)"
        />
        <div
            v-else
            class="community-stage"
            :class="{ 'has-community-dock-actions': !isCommunityEntry && (isMyCommunityRoute || hasMyCommunity || boardEntry || reviewStatusLabel) }"
        >
            <home-nav-bar @click-notice="$go(2, '/noticeList')" />

            <van-loading v-if="isCommunityEntry" class="community-entry-loading" color="var(--app-primary)">
                {{ $t('加载中 ...') }}
            </van-loading>

            <transition name="community-discovery-slide">
                <div
                    v-if="hasVisitedDiscovery"
                    v-show="isDiscoveryRoute"
                    :inert="isDiscoveryRoute ? null : ''"
                    class="community-page"
                >
                    <mescroll-vue
                        class="community-scroll"
                        :down="discoveryScrollDown"
                        :up="discoveryScrollUp"
                        @init="discoveryScroll = $event"
                        @hook:beforeDestroy="destroyDiscoveryScroll"
                    >
                        <main class="community-content">
                            <section class="community-hero">
                                <img class="hero-trophy" src="@img/community/hero-trophy.png" alt="" />
                                <h1>{{ $t('社区排行榜') }}</h1>
                                <p>{{ $t('实力成就排名，业绩见证荣耀') }}</p>
                                <button type="button" class="hero-ranking df-aic-jucen" @click="openCommunitySubpage('communityRanking')">
                                    <img src="@img/community/ranking-trophy.png" alt="" />
                                    <span>{{ $t('查看排行') }}</span>
                                    <img src="@img/community/ranking-arrow.svg" alt="" />
                                </button>
                            </section>

                            <div class="community-search df-aic" role="search">
                                <img src="@img/community/search.svg" alt="" />
                                <input
                                    v-model="keyword"
                                    type="search"
                                    maxlength="100"
                                    :aria-label="$t('搜索您心仪的社区')"
                                    :placeholder="$t('搜索您心仪的社区')"
                                    autocomplete="off"
                                />
                                <button
                                    v-if="keyword"
                                    type="button"
                                    class="search-clear df-aic-jucen"
                                    :aria-label="$t('清空搜索')"
                                    @click="keyword = ''"
                                >
                                    <van-icon name="clear" />
                                </button>
                            </div>

                            <section class="community-discovery">
                                <div class="discovery-heading df-aic-jusb">
                                    <h2>{{ $t('发现社区') }}</h2>
                                    <button v-if="!activeCommunityInfo" type="button" class="create-trigger df-aic" @click="showCreate = true">
                                        <img src="@img/community/create.svg" alt="" />
                                        <span>{{ $t('创建社区') }}</span>
                                    </button>
                                </div>

                                <div v-if="discoveryCommunities.length" class="community-list">
                                    <article v-for="community in discoveryCommunities" :key="community.id" class="community-card">
                                        <div class="card-header df">
                                            <img class="card-cover" :src="community.cover" alt="" />
                                            <div class="card-info">
                                                <h3>{{ community.name }}</h3>
                                                <p class="card-creator">
                                                    {{ $t('创建人') }} {{ community.creator || (community.owned ? $t('本人') : '--') }}
                                                </p>
                                                <div v-if="!community.owned" class="card-avatars df-aic" aria-hidden="true">
                                                    <img v-for="avatar in memberAvatars" :key="avatar" :src="avatar" alt="" />
                                                </div>
                                                <p class="card-count">
                                                    {{ $t('社区人数') }} {{ community.member_count }}/{{ community.member_limit }}
                                                </p>
                                            </div>
                                        </div>
                                        <p v-if="community.description" class="card-description">{{ community.description }}</p>
                                        <button
                                            type="button"
                                            class="card-apply"
                                            :disabled="!isCurrentCommunity(community) && (!!activeCommunityInfo || community.owned || isApplying)"
                                            @click="openCommunityCard(community)"
                                        >
                                            {{ $t(applicationLabel(community)) }}
                                        </button>
                                    </article>
                                </div>
                                <no-data v-else-if="hasLoadedDiscovery" />
                            </section>
                        </main>
                    </mescroll-vue>
                </div>
            </transition>
            <transition name="my-community-slide">
                <router-view
                    v-if="isMyCommunityRoute && hasMyCommunity"
                    :key="activeCommunityInfo.id"
                    ref="myCommunityPage"
                    class="my-community-stage"
                    :community-info="activeCommunityInfo"
                    :refresh-community="loadCommunityInfo"
                    :can-manage="isCommunityManager"
                    :board-entry="boardEntry"
                    @open-board="openBoard"
                    @open-new-members="openCommunitySubpage('communityNewMembers')"
                    @open-assessment="openCommunitySubpage('communityAssessment')"
                    @open-live-join="openLiveJoin"
                />
            </transition>

            <footer class="community-dock">
                <div
                    v-if="!isCommunityEntry && !reviewStatusLabel && (isMyCommunityRoute || hasMyCommunity || boardEntry)"
                    class="community-dock-actions"
                    :class="{ 'has-management-actions': showManagementActions }"
                >
                    <button
                        v-if="!isMyCommunityRoute && boardEntry"
                        type="button"
                        class="board-role-entry df-aic-jucen"
                        @click="openBoard"
                    >
                        <img :src="boardEntry.icon" alt="" />
                        <span>{{ $t(boardEntry.label) }}</span>
                    </button>
                    <button
                        v-if="canQuitCommunity"
                        type="button"
                        class="community-quit-entry df-aic-jucen"
                        :disabled="!!quitRequest"
                        @click="quitCommunity"
                    >
                        <img src="@img/community/my-community/quit-entry.svg" alt="" />
                        <span>{{ $t('退出社区') }}</span>
                    </button>
                    <button
                        v-if="isMyCommunityRoute || hasMyCommunity"
                        type="button"
                        class="my-community-entry"
                        @click="switchCommunityView"
                    >
                        {{ $t(communityEntryLabel) }}
                    </button>
                    <template v-if="showManagementActions">
                        <button
                            type="button"
                            class="community-invite-entry df-aic-jucen"
                            :aria-label="$t('添加新成员')"
                            aria-haspopup="dialog"
                            @click="showInvite = true"
                        >
                            <img src="@img/community/my-community/invite-entry.svg" alt="" />
                        </button>
                        <button type="button" class="community-apply-live-entry" @click="openLiveApplication">
                            {{ $t('申请直播') }}
                        </button>
                    </template>
                </div>
                <button
                    v-else-if="!isCommunityEntry && reviewStatusLabel"
                    type="button"
                    class="community-review df-aic-jusb"
                    @click="openCommunitySubpage('communityReview')"
                >
                    <span>{{ $t(reviewStatusLabel) }}</span>
                    <img src="@img/community/review-arrow.svg" alt="" />
                </button>
                <home-tab-bar class="community-dock-tabs" active="community" />
            </footer>
        </div>

        <van-popup
            v-model="showLiveJoin"
            get-container="body"
            class="community-live-join-popup"
            overlay-class="community-live-join-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-live-join-title"
        >
            <section v-if="liveJoin" class="community-live-join">
                <div ref="liveJoinPanel" class="dialog-panel">
                    <header class="dialog-header">
                        <h2 id="community-live-join-title">{{ $t('加入直播间') }}</h2>
                        <button type="button" class="dialog-close" :aria-label="$t('关闭')" @click="showLiveJoin = false">
                            <img src="@img/community/create-close.svg" alt="" />
                        </button>
                    </header>
                    <img class="dialog-divider" src="@img/community/create-divider.png" alt="" />
                    <div class="live-join-content">
                        <div v-if="liveJoin.joinQr" class="live-join-qr">
                            <p>{{ $t('扫描下方二维码进入直播间') }}</p>
                            <div class="live-join-qr-frame">
                                <div class="live-join-qr-panel">
                                    <img :src="liveJoin.joinQr" :alt="$t('直播间二维码')" />
                                </div>
                            </div>
                        </div>
                        <div class="live-join-details">
                            <h3>{{ $t('直播间链接') }}</h3>
                            <div class="live-join-link-row">
                                <span class="live-join-address" :class="{ 'live-join-address-empty': !liveJoin.joinLink }">
                                    <img src="@img/community/my-community/live-join/link.svg" alt="" />
                                    <span>{{ liveJoin.joinLink || $t('暂无直播间链接') }}</span>
                                </span>
                                <button
                                    type="button"
                                    class="live-join-copy"
                                    :aria-label="$t('复制')"
                                    :disabled="!liveJoin.joinLink"
                                    @click="copyLiveJoinLink"
                                >
                                    <img src="@img/community/my-community/live-join/copy.svg" alt="" />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </van-popup>

        <van-popup
            v-model="showInvite"
            :close-on-click-overlay="!inviteRequest"
            get-container="body"
            class="community-invite-popup"
            overlay-class="community-invite-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-invite-title"
            @closed="inviteAccount = ''"
        >
            <section class="community-invite">
                <div class="dialog-panel">
                    <header class="dialog-header">
                        <h2 id="community-invite-title">{{ $t('添加新成员') }}</h2>
                        <button type="button" class="dialog-close" :disabled="!!inviteRequest" :aria-label="$t('关闭')" @click="showInvite = false">
                            <img src="@img/community/create-close.svg" alt="" />
                        </button>
                    </header>
                    <img class="dialog-divider" src="@img/community/create-divider.png" alt="" />
                    <form class="community-form" @submit.prevent="confirmInvite">
                        <label class="dialog-field">
                            <span>{{ $t('成员账号') }}</span>
                            <input
                                v-model.trim="inviteAccount"
                                type="text"
                                maxlength="255"
                                :disabled="!!inviteRequest"
                                autocomplete="off"
                                autocapitalize="off"
                                :placeholder="$t('请输入成员邮箱/地址')"
                            />
                        </label>
                        <button type="submit" class="common-btn" :disabled="!!inviteRequest">
                            <van-loading v-if="inviteRequest" size="16px" color="inherit">{{ $t('提交中') }}</van-loading>
                            <template v-else>{{ $t('添加') }}</template>
                        </button>
                    </form>
                </div>
            </section>
        </van-popup>

        <van-popup
            v-model="showCreate"
            :close-on-click-overlay="!isCreating"
            get-container="body"
            class="community-create-popup"
            overlay-class="community-create-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-create-title"
        >
            <section class="community-create">
                <div class="dialog-panel">
                    <header class="dialog-header">
                        <h2 id="community-create-title">{{ $t('创建社区') }}</h2>
                        <button type="button" class="dialog-close create-close" :disabled="isCreating" :aria-label="$t('关闭')" @click="showCreate = false">
                            <img src="@img/community/create-close.svg" alt="" />
                        </button>
                    </header>
                    <img class="dialog-divider" src="@img/community/create-divider.png" alt="" />
                    <form class="community-form" @submit.prevent="createCommunity">
                        <label class="create-avatar">
                            <span>
                                {{ $t('社区头像') }}
                                <small>{{ $t('上传清晰图片') }}</small>
                            </span>
                            <span class="avatar-picker">
                                <img v-if="draft.avatar" :src="draft.avatar" alt="" @error="discardInvalidAvatar" />
                                <img v-else src="@img/community/create-avatar.svg" alt="" />
                                <input
                                    type="file"
                                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                                    :disabled="isCreating"
                                    :aria-label="$t('社区头像')"
                                    @change="selectAvatar"
                                />
                            </span>
                        </label>
                        <label class="dialog-field create-field">
                            <span>{{ $t('社区名称') }}</span>
                            <input
                                ref="communityName"
                                v-model.trim="draft.name"
                                type="text"
                                maxlength="100"
                                :disabled="isCreating"
                                :placeholder="$t('请给社区起一个名称吧！')"
                            />
                        </label>
                        <label class="dialog-field create-field">
                            <span>{{ $t('院长账号') }}</span>
                            <input
                                ref="deanAccount"
                                v-model.trim="draft.deanAccount"
                                type="text"
                                maxlength="255"
                                :disabled="isCreating"
                                autocapitalize="off"
                                autocomplete="off"
                                :placeholder="draft.previousDeanEmail || $t('指定社区院长邮箱/地址')"
                            />
                            <small v-if="draft.previousDeanEmail" class="dean-account-hint">
                                {{ $t('院长邮箱已脱敏，请填写完整邮箱或地址') }}
                            </small>
                        </label>
                        <label class="dialog-field create-field">
                            <span>{{ $t('社区介绍') }}</span>
                            <textarea
                                v-model.trim="draft.description"
                                rows="3"
                                maxlength="500"
                                :disabled="isCreating"
                                :placeholder="$t('请简单介绍一下你的社区')"
                            ></textarea>
                        </label>
                        <button type="submit" class="common-btn" :disabled="isCreating">
                            <van-loading v-if="isCreating" size="16px" color="inherit">{{ $t('提交中') }}</van-loading>
                            <template v-else>{{ $t('提交') }}</template>
                        </button>
                    </form>
                </div>
            </section>
        </van-popup>

    </div>
</template>

<script>
import HomeNavBar from '@/components/homeNavBar'
import HomeTabBar from '@/components/homeTabBar'
import creatorsCover from '@img/community/cover-creators.png'
import memberOne from '@img/community/member-one.png'
import memberTwo from '@img/community/member-two.png'
import memberThree from '@img/community/member-three.png'
import councilEntryCrown from '@img/community/board-role-crown.png'
import directorEntryCrown from '@img/community/director-home-crown.png'

function mapDiscoveryCommunity(item) {
    return {
        id: item.id,
        name: item.name,
        creator: item.email || item.address,
        member_count: item.member_count,
        member_limit: item.community_max_num,
        description: item.desc,
        cover: item.logo || creatorsCover,
        owned: item.is_creator === 1,
    }
}

function emptyCommunityDraft() {
    return { name: '', deanAccount: '', previousDeanEmail: '', description: '', avatar: '', avatarFile: null, logo: '' }
}

const communityAvatarTypes = ['image/jpeg', 'image/jpg', 'image/png']
const communityAvatarMaxSize = 20 * 1024 * 1024

const managementRoles = { 1: 'ceo', 2: 'dean' }
const organizationRoles = {
    1: { label: '董事', icon: directorEntryCrown, route: 'communityDirector' },
    2: { label: '理事', icon: councilEntryCrown, route: 'communityCouncil' },
}

const liveApplicationReturnRoutes = {
    communityDirectorLive: 'communityDirector',
    communityCouncilLive: 'communityCouncil',
    communityMineLive: 'communityMine',
}

export default {
    name: 'Community',
    components: { HomeNavBar, HomeTabBar },
    data() {
        return {
            keyword: '',
            discoverySearchTimer: null,
            discoveryRequest: null,
            hasVisitedDiscovery: false,
            discoveryScroll: null,
            discoveryCommunities: [],
            hasLoadedDiscovery: false,
            discoveryScrollDown: {
                textInOffset: this.$t('下拉刷新'),
                textOutOffset: this.$t('释放更新'),
                textLoading: this.$t('加载中 ...'),
            },
            discoveryScrollUp: {
                callback: this.loadDiscoveryPage,
                page: { num: 0, size: 10 },
                noMoreSize: 5,
                htmlLoading: `<p class="upwarp-progress mescroll-rotate"></p><p class="upwarp-tip">${this.$t('加载中 ...')}</p>`,
                htmlNodata: `<p class="upwarp-nodata">${this.$t('没有更多了')}</p>`,
                empty: { use: false },
            },
            showCreate: false,
            showInvite: false,
            showLiveJoin: false,
            liveJoin: null,
            inviteAccount: '',
            inviteRequest: null,
            quitRequest: null,
            openedCommunitySubpages: new Set(),
            communityInfo: null,
            communityInfoRequest: null,
            organizationInfo: undefined,
            organizationInfoRequest: null,
            selectedCouncilMember: null,
            isApplying: false,
            creationRequest: null,
            draft: emptyCommunityDraft(),
            memberAvatars: [memberOne, memberTwo, memberThree],
        }
    },
    computed: {
        isCreating() {
            return Boolean(this.creationRequest)
        },
        isCommunityEntry() {
            return this.$route.name === 'community'
        },
        isDiscoveryRoute() {
            return this.$route.name === 'communityDiscovery'
        },
        isMyCommunityRoute() {
            return this.$route.name === 'communityMine'
        },
        isOrganizationBoardRoute() {
            return this.$route.name === 'communityDirector' || this.$route.name === 'communityCouncil'
        },
        isLiveApplicationRoute() {
            return this.$route.matched.some(record => Boolean(liveApplicationReturnRoutes[record.name]))
        },
        activeCommunityInfo() {
            return this.communityInfo?.status === 3 ? this.communityInfo : null
        },
        managementRole() {
            return managementRoles[this.activeCommunityInfo?.role] || ''
        },
        isCommunityManager() {
            return Boolean(this.managementRole)
        },
        showManagementActions() {
            return this.isMyCommunityRoute && this.isCommunityManager
        },
        canQuitCommunity() {
            return this.isMyCommunityRoute && this.activeCommunityInfo?.role === 3
        },
        hasMyCommunity() {
            return Boolean(this.activeCommunityInfo)
        },
        communityEntryLabel() {
            if (this.showManagementActions || this.canQuitCommunity) return '全网社区'
            return this.isMyCommunityRoute ? '前往全网社区' : '我的社区'
        },
        boardEntry() {
            const role = this.organizationInfo === null
                ? undefined
                : this.organizationInfo?.role || this.activeCommunityInfo?.org_role
            return organizationRoles[role] || null
        },
        searchKeyword() {
            return this.keyword.trim()
        },
        creationReview() {
            const info = this.communityInfo
            if (!info || ![1, 2].includes(info.status)) return null

            const community = mapDiscoveryCommunity(info)
            return {
                community: { ...community, dean_account: info.dean_email },
                status: info.status === 2 ? 'rejected' : 'pending',
                ceo: community.creator,
                submitted_at: info.created_at,
                rejection_reason: info.reject_reason,
            }
        },
        reviewStatusLabel() {
            if (!this.creationReview) return ''
            if (this.creationReview.status === 'rejected') {
                return '创建社区已被驳回，请重新提交'
            }
            return '创建社区正在审核中'
        },
    },
    watch: {
        '$route': {
            immediate: true,
            handler(route, previousRoute) {
                const { name } = route
                const previousName = previousRoute?.name
                if (name === previousName && !this.isCommunityEntry) return
                if (name === 'communityDiscovery') this.hasVisitedDiscovery = true
                this.showLiveJoin = false
                if (name !== 'communityMine') {
                    this.showInvite = false
                    this.inviteRequest?.abort()
                }
                if (!previousName) return
                if (this.isCommunityEntry) {
                    this.openDefaultCommunity()
                } else if (previousName !== 'community' && ['communityDiscovery', 'communityMine', 'communityReview'].includes(name)) {
                    this.loadCommunityInfo()
                }
            },
        },
        searchKeyword() {
            clearTimeout(this.discoverySearchTimer)
            this.discoveryRequest?.abort()
            this.discoverySearchTimer = setTimeout(() => {
                this.discoverySearchTimer = null
                this.discoveryCommunities = []
                this.hasLoadedDiscovery = false
                this.reloadDiscovery()
            }, 400)
        },
        activeCommunityInfo(info) {
            if (info) this.showCreate = false
        },
    },
    mounted() {
        if (this.$route.meta.organizationBrowseReturnRoute) return
        if (this.isCommunityEntry) this.openDefaultCommunity()
        else this.loadCommunityInfo()
        if (!this.isOrganizationBoardRoute) this.loadOrganizationInfo()
    },
    beforeDestroy() {
        clearTimeout(this.discoverySearchTimer)
        this.destroyDiscoveryScroll()
        this.communityInfoRequest?.abort()
        this.organizationInfoRequest?.abort()
        this.creationRequest?.abort()
        this.inviteRequest?.abort()
        this.quitRequest?.abort()
        this.revokeDraftAvatar()
    },
    methods: {
        async openDefaultCommunity() {
            const entry = this.$route
            const loaded = await this.loadCommunityInfo()
            if (this.$route !== entry) return

            const name = loaded && this.hasMyCommunity ? 'communityMine' : 'communityDiscovery'
            this.$router.replace({ name, query: entry.query, hash: entry.hash })
                .catch(error => console.log('打开默认社区页面失败', error))
        },
        switchCommunityView() {
            const name = this.isMyCommunityRoute ? 'communityDiscovery' : 'communityMine'
            this.$router.replace({ name }).catch(error => console.log('切换社区页面失败', error))
        },
        destroyDiscoveryScroll() {
            if (!this.discoveryScroll) return
            this.discoveryRequest?.abort()
            this.discoveryScroll.destroy()
            this.discoveryScroll = null
        },
        reloadDiscovery() {
            if (!this.discoveryScroll) return
            this.discoveryScroll.setScrollTop(0)
            this.discoveryScroll.resetUpScroll()
        },
        async loadDiscoveryPage(page, mescroll) {
            if (this.discoveryScroll !== mescroll || this.discoverySearchTimer !== null) return
            const pageNo = page.num
            const name = this.searchKeyword
            if (pageNo === 1 && mescroll.isDownScrolling) {
                this.loadCommunityInfo()
                this.loadOrganizationInfo()
            }
            this.discoveryRequest?.abort()
            const request = new AbortController()
            this.discoveryRequest = request
            const isCurrentRequest = () =>
                this.discoveryScroll === mescroll && this.discoveryRequest === request &&
                !request.signal.aborted && this.searchKeyword === name
            try {
                const params = { page_no: pageNo, page_size: page.size }
                if (name) params.name = name
                const res = await this.$http.get('/api/community', params, { signal: request.signal })
                if (!isCurrentRequest()) return
                if (res.code !== 200 || !Array.isArray(res.data?.list)) {
                    throw new Error('社区列表响应格式不匹配')
                }

                const list = res.data.list.map(mapDiscoveryCommunity)
                this.discoveryCommunities = pageNo === 1 ? list : this.discoveryCommunities.concat(list)
                this.hasLoadedDiscovery = true
                await this.$nextTick()
                if (isCurrentRequest()) mescroll.endSuccess(list.length)
            } catch (error) {
                if (!isCurrentRequest()) return
                console.log('社区列表加载失败', error)
                mescroll.endErr()
                if (!error?.status) this.$toast(this.$t('加载失败'))
            } finally {
                if (this.discoveryRequest === request) this.discoveryRequest = null
            }
        },
        openCommunitySubpage(name, params) {
            this.openedCommunitySubpages.add(name)
            this.$router.push({ name, params })
        },
        closeCommunitySubpage(fallback = 'communityDiscovery', params) {
            if (this.openedCommunitySubpages.has(this.$route.name)) {
                this.$router.back()
                return
            }
            this.$router.replace({ name: fallback, params })
        },
        openBoard() {
            if (this.boardEntry) this.openCommunitySubpage(this.boardEntry.route)
        },
        openBoardAssessment() {
            const name = this.$route.name === 'communityDirector' ? 'communityDirectorAssessment' : 'communityCouncilAssessment'
            this.openCommunitySubpage(name)
        },
        openCouncilCommunities(member) {
            this.selectedCouncilMember = member
            this.openCommunitySubpage('communityDirectorCouncilCommunities', { councilId: String(member.id) })
        },
        openSubordinateCommunity(communityId) {
            const { councilId } = this.$route.params
            if (councilId) {
                this.openCommunitySubpage('communityDirectorCouncilCommunity', { councilId, communityId: String(communityId) })
            } else {
                this.openCommunitySubpage('communityCouncilCommunity', { communityId: String(communityId) })
            }
        },
        closeOrganizationBrowse() {
            const fallback = this.$route.meta.organizationBrowseReturnRoute
            const params = fallback === 'communityDirectorCouncilCommunities'
                ? { councilId: this.$route.params.councilId }
                : undefined
            this.closeCommunitySubpage(fallback, params)
        },
        openLiveJoin(details) {
            this.liveJoin = details
            this.showLiveJoin = true
        },
        copyLiveJoinLink() {
            if (!this.liveJoin?.joinLink) return
            this.$copyText(this.liveJoin.joinLink, this.$refs.liveJoinPanel).then(() => {
                this.$messageTip.success(this.$t('复制成功'))
            }).catch(() => {
                this.$messageTip.error(this.$t('复制失败'))
            })
        },
        openLiveApplication() {
            if (this.showManagementActions) {
                this.openCommunitySubpage('communityMineLive', { role: this.managementRole })
                return
            }
            const name = this.$route.name === 'communityDirector' ? 'communityDirectorLive' : 'communityCouncilLive'
            this.openCommunitySubpage(name)
        },
        closeLiveApplication() {
            this.closeCommunitySubpage(liveApplicationReturnRoutes[this.$route.name])
        },
        async confirmInvite() {
            if (!this.showManagementActions || this.inviteRequest) return
            const account = this.inviteAccount
            if (!account) {
                this.$toast(this.$t('请输入成员邮箱/地址'))
                return
            }
            const request = new AbortController()
            this.inviteRequest = request
            const communityId = this.activeCommunityInfo.id
            try {
                const res = await this.$http.post('/api/community/invite', { account }, { signal: request.signal })
                if (request.signal.aborted || this.activeCommunityInfo?.id !== communityId || res.code !== 200) return
                if (!Array.isArray(res.data) || res.data.length) throw new Error('添加社区成员响应格式不匹配')

                this.inviteAccount = ''
                this.showInvite = false
                this.$messageTip.success(this.$t('已添加成员'))
                this.$refs.myCommunityPage?.reloadMembers()
            } catch (error) {
                if (request.signal.aborted) return
                console.log('添加社区成员失败', error?.status || error?.message)
                if (!error?.status) {
                    this.$toast(this.$t('操作结果未确认，正在刷新列表'))
                    this.$refs.myCommunityPage?.reloadMembers()
                }
            } finally {
                if (this.inviteRequest === request) this.inviteRequest = null
            }
        },
        async quitCommunity() {
            if (!this.canQuitCommunity || this.quitRequest) return
            const request = new AbortController()
            this.quitRequest = request
            try {
                const confirmed = await this.$dialog.confirm({
                    title: this.$t('退出社区'),
                    message: this.$t('是否确认退出社区？'),
                    confirmButtonText: this.$t('确认'),
                    cancelButtonText: this.$t('取消'),
                    allowHtml: false,
                }).then(() => true, () => false)
                if (!confirmed || request.signal.aborted || !this.canQuitCommunity) return

                const res = await this.$http.post('/api/community/quit', null, {
                    signal: request.signal,
                    headers: { 'Content-Type': null },
                })
                if (request.signal.aborted || res.code !== 200) return
                if (!Array.isArray(res.data) || res.data.length) throw new Error('退出社区响应格式不匹配')

                this.communityInfoRequest?.abort()
                this.communityInfo = null
                if (this.isMyCommunityRoute) {
                    this.$router.replace({ name: 'communityDiscovery' })
                } else {
                    this.loadCommunityInfo()
                }
                this.reloadDiscovery()
                this.$messageTip.success(this.$t('已退出社区'))
            } catch (error) {
                if (request.signal.aborted) return
                console.log('退出社区失败', error?.status || error?.message)
                if (!error?.status) {
                    this.$toast(this.$t('退出结果未确认，正在刷新社区状态'))
                    await this.loadCommunityInfo()
                    this.reloadDiscovery()
                }
            } finally {
                if (this.quitRequest === request) this.quitRequest = null
            }
        },
        isCurrentCommunity(community) {
            const currentId = this.activeCommunityInfo?.id
            return currentId != null && community.id != null && String(currentId) === String(community.id)
        },
        applicationLabel(community) {
            if (this.isCurrentCommunity(community)) return '进入社区'
            return community.owned ? '我的社区' : '申请加入社区'
        },
        openCommunityCard(community) {
            if (this.isCurrentCommunity(community)) {
                this.switchCommunityView()
                return
            }
            this.applyToCommunity(community)
        },
        async applyToCommunity(community) {
            if (this.activeCommunityInfo || this.isApplying || community.owned) return
            this.isApplying = true
            try {
                const confirmed = await this.$dialog.confirm({
                    title: this.$t('申请加入社区'),
                    message: this.$t('确认申请加入 {name}？', { name: community.name }),
                    confirmButtonText: this.$t('确认'),
                    cancelButtonText: this.$t('取消'),
                    allowHtml: false,
                }).then(() => true, () => false)
                if (!confirmed || this.activeCommunityInfo) return

                const res = await this.$http.post('/api/community/apply', { community_id: community.id })
                if (res.code !== 200) return
                if (!Array.isArray(res.data) || res.data.length) throw new Error('申请加入社区响应格式不匹配')

                this.$messageTip.success(this.$t('入群申请已提交'))
                await this.loadCommunityInfo()
            } catch (error) {
                console.log('申请加入社区失败', error)
                if (!error?.status) this.$toast(this.$t('操作失败'))
            } finally {
                this.isApplying = false
            }
        },
        async loadOrganizationInfo() {
            this.organizationInfoRequest?.abort()
            const request = new AbortController()
            this.organizationInfoRequest = request
            try {
                const res = await this.$http.get('/api/community/org', {}, { signal: request.signal })
                if (request.signal.aborted || res.code !== 200) return this.organizationInfo

                const info = res.data
                if (Array.isArray(info) && info.length === 0) {
                    this.organizationInfo = null
                } else if (info && typeof info === 'object' && !Array.isArray(info)) {
                    this.organizationInfo = info
                } else {
                    throw new Error('组织身份响应格式不匹配')
                }
                return this.organizationInfo
            } catch (error) {
                if (!request.signal.aborted) console.log('组织身份加载失败', error?.status || error?.message)
                return this.organizationInfo
            } finally {
                if (this.organizationInfoRequest === request) this.organizationInfoRequest = null
            }
        },
        async loadCommunityInfo() {
            this.communityInfoRequest?.abort()
            const request = new AbortController()
            this.communityInfoRequest = request
            try {
                const res = await this.$http.get('/api/community/info', {}, { signal: request.signal })
                if (request.signal.aborted || res.code !== 200) return false

                const info = res.data
                if (Array.isArray(info) && info.length === 0) {
                    this.communityInfo = null
                } else if (info && !Array.isArray(info) && [0, 1, 2, 3, 4].includes(info.status)) {
                    this.communityInfo = info
                } else {
                    throw new Error('我的社区响应格式不匹配')
                }

                if (this.isMyCommunityRoute && !this.hasMyCommunity) {
                    this.$router.replace({ name: 'communityDiscovery' })
                }
                return true
            } catch (error) {
                if (request.signal.aborted) return false
                console.log('我的社区加载失败', error)
                if (!error?.status) this.$toast(this.$t('加载失败'))
                return false
            } finally {
                if (this.communityInfoRequest === request) this.communityInfoRequest = null
            }
        },
        selectAvatar(event) {
            const input = event.target
            const file = input.files[0]
            if (!file) return

            input.value = ''
            if (this.isCreating) return
            const isSupported = file.type
                ? communityAvatarTypes.includes(file.type)
                : /\.(jpe?g|png)$/i.test(file.name)
            if (!isSupported || !file.size) {
                this.$toast(this.$t('请选择有效的图片'))
                return
            }
            if (file.size > communityAvatarMaxSize) {
                this.$toast(this.$t('图片大小不能超过 20 MB'))
                return
            }

            this.revokeDraftAvatar()
            this.draft.avatar = URL.createObjectURL(file)
            this.draft.avatarFile = file
            this.draft.logo = ''
        },
        discardInvalidAvatar(event) {
            if (event.target.getAttribute('src') !== this.draft.avatar) return

            if (this.draft.avatarFile) {
                this.revokeDraftAvatar()
                this.draft.avatarFile = null
                this.draft.logo = ''
                this.$toast(this.$t('请选择有效的图片'))
            }
            this.draft.avatar = ''
        },
        revokeDraftAvatar() {
            if (this.draft.avatarFile) URL.revokeObjectURL(this.draft.avatar)
        },
        resetCommunityDraft() {
            this.revokeDraftAvatar()
            this.draft = emptyCommunityDraft()
        },
        retryCreateCommunity() {
            if (this.activeCommunityInfo) return
            this.resetCommunityDraft()
            const info = this.communityInfo
            if (info?.status === 2) {
                const logo = info.logo || ''
                this.draft.name = info.name || ''
                this.draft.description = info.desc || ''
                this.draft.previousDeanEmail = info.dean_email || ''
                this.draft.avatar = logo
                this.draft.logo = logo
            }
            this.showCreate = true
        },
        async uploadCommunityLogo(file, signal) {
            const form = new FormData()
            form.append('upload', file)
            const res = await this.$http.post('/api/uploads', form, {
                signal,
                timeout: 60000,
                skipAuth: true,
                skipUnauthorizedRedirect: true,
            })
            const logo = [res.data?.path, res.data?.url].find(value => typeof value === 'string' && value && value.length <= 255)
            if (res.code !== 200 || !logo) throw new Error('社区头像上传响应格式不匹配')
            return logo
        },
        async createCommunity() {
            if (this.activeCommunityInfo || this.isCreating) return
            if (!this.draft.name) {
                this.$refs.communityName.focus()
                this.$toast(this.$t('请输入社区名称'))
                return
            }
            if (!this.draft.deanAccount) {
                this.$refs.deanAccount.focus()
                this.$toast(this.$t('指定社区院长邮箱/地址'))
                return
            }

            const request = new AbortController()
            this.creationRequest = request
            const { name, deanAccount, description, avatarFile } = this.draft
            try {
                if (avatarFile && !this.draft.logo) {
                    this.draft.logo = await this.uploadCommunityLogo(avatarFile, request.signal)
                }
                if (request.signal.aborted || this.activeCommunityInfo) return

                const res = await this.$http.post('/api/community/create', {
                    name,
                    dean_account: deanAccount,
                    desc: description || null,
                    logo: this.draft.logo || null,
                }, { signal: request.signal })
                if (request.signal.aborted || res.code !== 200) return
                if (!Array.isArray(res.data) || res.data.length) throw new Error('创建社区响应格式不匹配')

                this.resetCommunityDraft()
                if (this.communityInfo?.status === 2) this.communityInfo = null
                this.$messageTip.success(this.$t('创建申请已提交'))
                await this.loadCommunityInfo()
                if (request.signal.aborted) return

                this.showCreate = false
                if (this.$route.name === 'communityReview' && this.$route.query.preview) {
                    this.$router.replace({ name: 'communityReview' })
                }
            } catch (error) {
                if (request.signal.aborted) return
                console.log('创建社区失败', error?.status || error?.message)
                if (!error?.status) this.$toast(this.$t('操作失败'))
            } finally {
                if (this.creationRequest === request) this.creationRequest = null
            }
        },
    },
}
</script>

<style scoped lang="less">
.community-stage {
    --community-header-height: 124px;
    --community-dock-height: 128px;
    --community-dock-space: calc(var(--community-dock-height) + env(safe-area-inset-bottom, 0px));

    position: relative;
    width: 750px;
    max-width: 100%;
    height: var(--app-viewport-height, 100vh);
    margin: 0 auto;
    overflow: hidden;
    background: #01050C;

    &::before {
        position: absolute;
        inset: 0 0 auto;
        height: var(--community-header-height);
        background: url('~@img/community/hero-background.png') center -29px / 750px 880px no-repeat;
        content: '';
    }

    .community-page,
    .my-community-stage {
        position: absolute;
        inset: var(--community-header-height) 0 var(--community-dock-space);
    }

    .community-entry-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
    }

    /deep/ .home-nav-bar {
        position: absolute;
        max-width: 100%;
    }

    .community-discovery-slide-enter-active,
    .community-discovery-slide-leave-active,
    .my-community-slide-enter-active,
    .my-community-slide-leave-active {
        transition: transform 300ms cubic-bezier(0.25, 0.65, 0.35, 1);
        pointer-events: none;
    }

    .community-discovery-slide-enter,
    .community-discovery-slide-leave-to {
        transform: translateX(-100%);
    }

    .my-community-slide-enter,
    .my-community-slide-leave-to {
        transform: translateX(100%);
    }

    @media (prefers-reduced-motion: reduce) {
        .community-discovery-slide-enter-active,
        .community-discovery-slide-leave-active,
        .my-community-slide-enter-active,
        .my-community-slide-leave-active {
            transition: none;
        }
    }

    h1, h2, h3, p {
        margin: 0;
    }

    .community-page button,
    .community-dock button {
        font-family: inherit;
        color: inherit;
        cursor: pointer;
        -webkit-appearance: none;
        appearance: none;
    }

    .community-dock {
        position: absolute;
        z-index: 99;
        right: 0;
        bottom: 0;
        left: 0;
        width: 750px;
        max-width: 100%;
        margin: 0 auto;
        padding: 0 30px calc(30px + env(safe-area-inset-bottom, 0px));
        pointer-events: none;

        .community-dock-tabs {
            position: static;
            width: 100%;
            transform: none;
            pointer-events: auto;
        }

        .community-review,
        .community-dock-actions {
            height: 88px;
            margin-bottom: 30px;
        }

        .community-dock-actions {
            display: flex;
            gap: 20px;

            button {
                flex: 1 1 0;
                min-width: 0;
                padding: 0 16px;
                border: 0;
                border-radius: 999px;
                color: var(--app-text);
                font-size: 32px;
                line-height: 44px;
                cursor: default;
            }

            .board-role-entry,
            .community-quit-entry {
                gap: 12px;
                background: var(--app-surface);
                box-shadow: inset 0 0 0 2px var(--app-surface);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                cursor: pointer;
                pointer-events: auto;
            }

            .board-role-entry {
                img {
                    flex: 0 0 auto;
                    width: 52px;
                    height: 52px;
                }
            }

            .community-quit-entry {
                font-weight: 400;

                img {
                    flex: 0 0 auto;
                    width: 40px;
                    height: 40px;
                }

                &:disabled {
                    cursor: default;
                    opacity: 0.6;
                }
            }

            .my-community-entry {
                background: var(--app-primary);
                cursor: pointer;
                pointer-events: auto;
            }

            &.has-management-actions {
                align-items: center;
                gap: 15px;

                .my-community-entry,
                .community-apply-live-entry {
                    height: 100%;
                    background: var(--app-surface);
                    box-shadow: inset 0 0 0 2px var(--app-surface);
                    backdrop-filter: blur(10px);
                    overflow-wrap: anywhere;
                    cursor: pointer;
                    pointer-events: auto;
                }

                .community-invite-entry {
                    flex: 0 0 80px;
                    height: 80px;
                    padding: 0;
                    background: transparent;
                    cursor: pointer;
                    pointer-events: auto;

                    img {
                        width: 80px;
                        height: 80px;
                    }
                }
            }
        }

        .community-review {
            width: 100%;
            gap: 16px;
            padding: 0 20px 0 30px;
            border: 0;
            border-radius: 999px;
            background: var(--app-primary);
            color: var(--app-text);
            font-size: 32px;
            line-height: 44px;
            text-align: left;

            img {
                display: block;
                flex: 0 0 auto;
                width: 52px;
                height: 52px;
            }
        }

        button.community-review {
            pointer-events: auto;
        }
    }

    &.has-community-dock-actions {
        --community-dock-height: 276px;

        .community-dock {
            padding-top: 30px;
            border-radius: 40px 40px 0 0;
            background: linear-gradient(180deg, var(--app-surface), rgba(255, 255, 255, 0.02));
            box-shadow: inset 0 0 0 2px var(--app-surface);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
        }
    }

    .community-scroll {
        position: absolute;
        inset: 0;
        height: auto;
        padding-bottom: 30px;
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .community-content {
        min-height: calc(var(--app-viewport-height, 100vh) - var(--community-header-height) - var(--community-dock-space) - 30px);
        padding: 0 30px;
        background: url('~@img/community/hero-background.png') center calc(-29px - var(--community-header-height)) / 750px 880px no-repeat;
    }

    .community-hero {
        position: relative;
        isolation: isolate;
        padding-top: 106px;

        .hero-trophy {
            position: absolute;
            top: 36px;
            right: -30px;
            z-index: -1;
            width: 410px;
            height: 387px;
            pointer-events: none;
        }

        h1 {
            max-width: 520px;
            font-size: 60px;
            font-weight: 500;
            line-height: 73px;
        }

        p {
            max-width: 410px;
            margin-top: 20px;
            color: var(--app-text-muted);
            font-size: 28px;
            line-height: 39px;
        }

        .hero-ranking {
            min-height: 78px;
            margin-top: 30px;
            padding: 10px 40px;
            gap: 10px;
            border: 0;
            border-radius: 999px;
            background: var(--app-primary);
            font-size: 28px;
            font-weight: 600;
            line-height: 39px;

            img:first-child {
                width: 36px;
                height: 36px;
            }

            img:last-child {
                width: 24px;
                height: 24px;
            }
        }
    }

    .community-search {
        position: relative;
        height: 80px;
        gap: 20px;
        margin-top: 40px;
        padding: 0 30px;
        border: 1px solid var(--app-surface);
        border-radius: 999px;
        background: var(--app-surface);
        backdrop-filter: blur(10px);

        &:focus-within {
            border-color: var(--app-border-strong);
        }

        img {
            width: 32px;
            height: 32px;
        }

        input {
            min-width: 0;
            flex: 1;
            padding: 0;
            border: 0;
            background: transparent;
            color: var(--app-text);
            font: inherit;
            font-size: 28px;
            line-height: 39px;

            &::placeholder {
                color: var(--app-text-disabled);
            }

            &::-webkit-search-cancel-button {
                display: none;
            }
        }

        .search-clear {
            width: 48px;
            height: 48px;
            padding: 0;
            border: 0;
            background: transparent;
            color: var(--app-text-muted);
            font-size: 28px;
        }
    }

    .community-discovery {
        padding-top: 40px;

        .discovery-heading {
            gap: 16px;
            margin-bottom: 30px;

            h2 {
                font-size: 32px;
                font-weight: 500;
                line-height: 39px;
            }

            .create-trigger {
                gap: 10px;
                padding: 0;
                border: 0;
                background: transparent;
                color: #FFAC00;
                font-size: 28px;
                font-weight: 500;
                line-height: 39px;
                text-align: right;

                img {
                    flex: 0 0 auto;
                    width: 32px;
                    height: 32px;
                }
            }
        }

        .community-list {
            display: grid;
            gap: 20px;

            .community-card {
                position: relative;
                isolation: isolate;
                padding: 0 24px 24px;

                &::before {
                    position: absolute;
                    z-index: -1;
                    inset: 10px 0 0;
                    border: 2px solid var(--app-surface);
                    border-radius: 40px;
                    background: linear-gradient(180deg, transparent, var(--app-surface));
                    backdrop-filter: blur(10px);
                    content: '';
                }

                .card-header {
                    align-items: flex-end;
                    gap: 24px;

                    .card-cover {
                        display: block;
                        flex: 0 0 auto;
                        width: 220px;
                        height: 220px;
                        border-radius: 32px;
                        object-fit: cover;
                    }

                    .card-info {
                        min-width: 0;
                        flex: 1;
                        padding: 30px 0 0;

                        h3 {
                            font-size: 32px;
                            font-weight: 500;
                            line-height: 39px;
                            overflow-wrap: anywhere;
                        }

                        .card-creator {
                            margin-top: 12px;
                            overflow: hidden;
                            color: var(--app-text-muted);
                            font-size: 24px;
                            line-height: 34px;
                            text-overflow: ellipsis;
                            white-space: nowrap;
                        }

                        .card-avatars {
                            margin-top: 21px;

                            img {
                                width: 32px;
                                height: 32px;

                                & + img {
                                    margin-left: -14px;
                                }
                            }
                        }

                        .card-count {
                            margin-top: 8px;
                            font-size: 24px;
                            line-height: 34px;
                        }
                    }
                }

                .card-description {
                    margin: 30px 0 0;
                    color: var(--app-text-muted);
                    font-size: 24px;
                    line-height: 34px;
                    overflow-wrap: anywhere;
                }

                .card-apply {
                    width: 100%;
                    min-height: 80px;
                    margin-top: 24px;
                    padding: 10px 20px;
                    border: 2px solid var(--app-surface);
                    border-radius: 20px;
                    background: transparent;
                    font-size: 28px;
                    line-height: 39px;

                    &:disabled {
                        color: var(--app-text-muted);
                        cursor: default;
                        opacity: 0.5;
                    }
                }
            }
        }
    }
}

.community-create-popup,
.community-invite-popup,
.community-live-join-popup {
    width: 630px;
    max-width: calc(100% - 32px);
    max-height: calc(var(--app-viewport-height, 100vh) - 48px);
    border-radius: 40px;
    overscroll-behavior: contain;
}

.community-create,
.community-invite,
.community-live-join {
    padding: 4px;
    border-radius: 40px;
    background: linear-gradient(180deg, var(--app-primary-strong), var(--app-primary));
    color: var(--app-text);
    font-family: "Helvetica Neue", Helvetica, "PingFang SC", Arial, sans-serif;

    .dialog-panel {
        border-radius: 36px;
        background: #000A25;
    }

    .dialog-header {
        position: relative;
        padding: 26px 76px 12px;

        h2 {
            margin: 0;
            text-align: center;
            font-size: 36px;
            font-weight: 500;
            line-height: 50px;
        }

        .dialog-close {
            position: absolute;
            top: 16px;
            right: 16px;
            padding: 0;
            border: 0;
            border-radius: 50%;
            background: transparent;
            cursor: pointer;

            img {
                display: block;
                width: 52px;
                height: 52px;
            }
        }
    }

    .dialog-divider {
        display: block;
        width: 100%;
        height: 20px;
    }

    .community-form {
        display: grid;
        gap: 30px;
        padding: 40px 26px 43px;
        font-size: 28px;
        line-height: 39px;

        .create-avatar {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 20px;

            small {
                display: block;
                margin-top: 16px;
                color: var(--app-text-muted);
                font-size: 24px;
                line-height: 34px;
            }

            .avatar-picker {
                position: relative;
                flex: 0 0 172px;
                height: 172px;
                overflow: hidden;
                border-radius: 24px;

                img {
                    display: block;
                    width: 172px;
                    height: 172px;
                    object-fit: cover;
                }

                input {
                    position: absolute;
                    inset: 0;
                    width: 100%;
                    height: 100%;
                    opacity: 0;
                    cursor: pointer;
                }

                &:focus-within {
                    outline: 2px solid var(--app-primary-light);
                    outline-offset: 2px;
                }
            }
        }

        .dialog-field {
            display: grid;
            gap: 20px;
            min-width: 0;

            input, textarea {
                width: 100%;
                min-width: 0;
                padding: 0 30px;
                border: 0;
                border-radius: 20px;
                background: var(--app-surface);
                color: var(--app-text);
                font: inherit;

                &::placeholder {
                    color: rgba(184, 195, 212, 0.5);
                }

                &:focus-visible {
                    outline: 2px solid var(--app-primary-light);
                    outline-offset: -2px;
                }
            }

            input {
                height: 90px;
            }

            textarea {
                display: block;
                height: 200px;
                padding-top: 26px;
                padding-bottom: 26px;
                resize: none;
            }

            .dean-account-hint {
                color: var(--app-text-muted);
                font-size: 24px;
                line-height: 32px;
            }
        }

        .common-btn {
            width: 100%;
            min-height: 80px;
            margin: 4px 0 0;
            padding: 10px 40px;
            border: 0;
            background: var(--app-primary);
            box-shadow: none;
            color: var(--app-text);
            font: inherit;
            font-weight: 600;
        }
    }
}

.community-invite .community-form {
    padding: 30px 26px 26px;

    .common-btn {
        margin-top: 0;
    }
}

.community-live-join .live-join-content {
    padding: 40px 26px 36px;

    .live-join-qr {
        text-align: center;

        p {
            margin: 0;
            font-size: 24px;
            line-height: 34px;
        }

        .live-join-qr-frame {
            display: grid;
            width: 400px;
            height: 400px;
            margin: 30px auto 0;
            place-items: center;
            background: url('~@img/community/my-community/live-join/qr-frame.svg') center / contain no-repeat;
        }

        .live-join-qr-panel {
            display: grid;
            width: 320px;
            height: 320px;
            place-items: center;
            background: url('~@img/community/my-community/live-join/qr-panel.svg') center / contain no-repeat;

            img {
                width: 266px;
                height: 266px;
                object-fit: contain;
            }
        }
    }

    .live-join-qr + .live-join-details {
        margin-top: 40px;
    }

    .live-join-details {
        h3 {
            margin: 0 0 20px;
            font-size: 28px;
            font-weight: 400;
            line-height: 39px;
        }

        .live-join-link-row {
            display: flex;
            align-items: center;
            height: 74px;
            padding: 0 10px 0 15px;
            border: 1px solid rgba(255, 255, 255, 0.2);
            border-radius: 20px;
            background: rgba(255, 255, 255, 0.1);

            .live-join-address {
                display: flex;
                align-items: center;
                flex: 1;
                gap: 12px;
                min-width: 0;
                color: #508DFF;
                font-size: 28px;
                line-height: 39px;

                img {
                    flex: 0 0 auto;
                    width: 42px;
                    height: 42px;
                }

                &.live-join-address-empty {
                    color: var(--app-text-muted);
                }

                span {
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
            }

            .live-join-copy {
                display: grid;
                place-items: center;
                flex: 0 0 48px;
                height: 52px;
                padding: 0;
                border: 0;
                background: transparent;
                cursor: pointer;

                &:disabled {
                    cursor: default;
                    opacity: 0.5;
                }

                img {
                    width: 30px;
                    height: 30px;
                }
            }
        }
    }
}

</style>

<style lang="less">
.van-overlay.community-create-overlay,
.van-overlay.community-invite-overlay,
.van-overlay.community-live-join-overlay {
    background: rgba(0, 0, 0, 0.5) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
}
</style>
