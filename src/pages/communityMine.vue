<template>
    <div class="my-community">
        <mescroll-vue
            class="my-community-scroll"
            :down="mescrollDown"
            :up="mescrollUp"
            @init="mescroll = $event"
        >
            <main class="my-community-content">
                <section class="community-profile">
                    <div class="profile-header df">
                        <img class="profile-cover" :src="profile.cover" alt="" />
                        <div class="profile-info">
                            <div class="profile-name df-aic">
                                <h1>{{ profile.name }}</h1>
                                <img v-if="canManage" src="@img/community/my-community/profile-edit.svg" alt="" />
                                <button
                                    v-if="canManage"
                                    type="button"
                                    class="profile-new-members"
                                    :class="{ 'has-pending': !communityInfo || communityInfo.has_pending === 1 }"
                                    :aria-label="$t('新成员')"
                                    @click="$emit('open-new-members')"
                                >
                                    <img src="@img/community/my-community/profile-member.svg" alt="" />
                                </button>
                            </div>
                            <p v-if="profile.ceo" class="profile-ceo">{{ $t('CEO') }} {{ profile.ceo }}</p>
                            <div class="profile-members">
                                <div class="profile-member-count">
                                    <span>{{ $t('社区人数') }} {{ profile.member_count }}/{{ profile.member_limit }}</span>
                                </div>
                                <button
                                    v-if="boardEntry"
                                    type="button"
                                    class="profile-board-entry df-aic-jucen"
                                    @click="$emit('open-board')"
                                >
                                    <img class="profile-board-crown" :src="boardEntry.icon" alt="" />
                                    <span>{{ $t(boardEntry.label) }}</span>
                                    <img class="profile-board-arrow" src="@img/community/board-home-score-arrow.svg" alt="" />
                                </button>
                            </div>
                        </div>
                    </div>
                    <p v-if="profile.description" class="profile-description">{{ profile.description }}</p>
                </section>

                <community-broadcasts
                    class="my-community-broadcasts"
                    :trainings="communityInfo ? communityInfo.trainings : undefined"
                    @open-live-join="$emit('open-live-join', $event)"
                />

                <section class="community-performance">
                    <h2 id="my-community-performance">{{ $t('社区每日业绩') }}</h2>
                    <div
                        class="performance-track"
                        role="progressbar"
                        aria-labelledby="my-community-performance"
                        :aria-valuenow="performance.daily"
                        :aria-valuemax="performance.dailyTarget"
                    >
                        <span :style="{ width: dailyProgress + '%' }"></span>
                    </div>
                    <div class="performance-progress df-aic-jusb">
                        <p v-if="performance.remaining !== null">{{ $t('还差 {amount} USDT 业绩', { amount: performance.remaining }) }}</p>
                        <p class="performance-target df-aic">
                            <span><strong>{{ performance.daily }}</strong>/{{ performance.dailyTargetText }}</span>
                            <img src="@img/community/my-community/daily-usdt.svg" alt="USDT" />
                        </p>
                    </div>

                    <div v-if="performance.score != null" class="community-score">
                        <h3>{{ $t('本月考核分数') }}</h3>
                        <div class="score-summary df-aic">
                            <p><strong>{{ performance.score }}</strong>{{ $t('分') }}</p>
                            <button v-if="canManage" type="button" class="score-entry df-aic-jucen" @click="$emit('open-assessment')">
                                <span>{{ $t('考核明细') }}</span>
                                <img src="@img/community/board-home-score-arrow.svg" alt="" />
                            </button>
                        </div>
                        <img class="score-medal" src="@img/community/board-home-score-medal.png" alt="" />
                    </div>

                    <dl class="performance-metrics">
                        <div>
                            <dt>{{ $t('社区总业绩(USDT)') }}</dt>
                            <dd><img src="@img/community/my-community/total-performance.svg" alt="" />{{ performance.total }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t('月超额量(USDT)') }}</dt>
                            <dd><img src="@img/community/my-community/monthly-excess.svg" alt="" />{{ performance.monthlyExcess }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t('月超额奖励(USDT)') }}</dt>
                            <dd><img src="@img/community/my-community/monthly-reward.svg" alt="" />{{ performance.monthlyReward }}</dd>
                        </div>
                    </dl>
                </section>

                <section class="community-members">
                    <h2>{{ $t('成员列表') }}</h2>
                    <article v-for="member in members" :key="member.id" class="member-card">
                        <header class="member-header df-aic-jusb">
                            <h3>{{ member.email || member.address || '--' }}</h3>
                            <span v-if="memberBadges[member.role]" class="member-badge df-aic">
                                <img :src="memberBadges[member.role].icon" alt="" />
                                {{ $t(memberBadges[member.role].label) }}
                            </span>
                            <button
                                v-else-if="canRemoveMember(member)"
                                type="button"
                                class="member-remove df-aic"
                                :disabled="!!kickRequest"
                                @click="removeMember(member)"
                            >
                                <van-icon name="manager-o" />
                                {{ $t('移出社区') }}
                            </button>
                        </header>
                        <p class="member-joined">{{ member.joined_at || '--' }}</p>
                        <dl>
                            <div class="df-aic-jusb">
                                <dt>{{ $t('日业绩') }}</dt>
                                <dd>{{ member.kpi == null ? '--' : member.kpi }}<span>/{{ member.daily_require == null ? '--' : member.daily_require }} USDT</span></dd>
                            </div>
                        </dl>
                    </article>
                    <no-data v-if="hasLoadedMembers && !members.length" />
                </section>
            </main>
        </mescroll-vue>
    </div>
</template>

<script>
import BigNumber from 'bignumber.js'
import profileCover from '@img/community/cover-creators.png'
import ceoBadge from '@img/community/my-community/ceo-badge.png'
import deanBadge from '@img/community/my-community/dean-badge.png'
import CommunityBroadcasts from '@components/communityBroadcasts.vue'

const memberBadges = {
    1: { label: 'CEO', icon: ceoBadge },
    2: { label: '院长', icon: deanBadge },
}

export default {
    name: 'CommunityMine',
    components: { CommunityBroadcasts },
    props: {
        communityInfo: {
            type: Object,
            default: null,
        },
        refreshCommunity: {
            type: Function,
            default: () => {},
        },
        readOnly: Boolean,
        canManage: Boolean,
        boardEntry: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {
            mescroll: null,
            membersRequest: null,
            kickRequest: null,
            hasLoadedMembers: false,
            mescrollDown: {
                textInOffset: this.$t('下拉刷新'),
                textOutOffset: this.$t('释放更新'),
                textLoading: this.$t('加载中 ...'),
            },
            mescrollUp: {
                callback: this.upCallback,
                page: { num: 0, size: 10 },
                noMoreSize: 5,
                htmlLoading: `<p class="upwarp-progress mescroll-rotate"></p><p class="upwarp-tip">${this.$t('加载中 ...')}</p>`,
                htmlNodata: `<p class="upwarp-nodata">${this.$t('没有更多了')}</p>`,
                empty: { use: false },
            },
            members: [],
            memberBadges,
        }
    },
    computed: {
        profile() {
            const info = this.communityInfo || {}
            return {
                cover: info.logo || profileCover,
                name: info.name || '--',
                ceo: info.email || info.address || (this.readOnly ? '--' : ''),
                member_count: info.member_count ?? '--',
                member_limit: info.community_max_num ?? '--',
                description: info.desc,
            }
        },
        performance() {
            const info = this.communityInfo || {}

            const remaining = new BigNumber(info.daily_require).minus(info.kpi)
            return {
                daily: info.kpi ?? '--',
                dailyTarget: info.daily_require,
                dailyTargetText: info.daily_require ?? '--',
                remaining: remaining.isFinite() ? BigNumber.maximum(remaining, 0).toFixed() : null,
                score: info.score,
                total: info.total_kpi ?? '--',
                monthlyExcess: info.excess_kpi ?? '--',
                monthlyReward: info.excess_reward ?? '--',
            }
        },
        dailyProgress() {
            const { daily, dailyTarget } = this.performance
            const progress = Number(daily) / Number(dailyTarget)
            return Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) * 100 : 0
        },
    },
    beforeDestroy() {
        this.membersRequest?.abort()
        this.kickRequest?.abort()
        if (!this.mescroll) return
        this.mescroll.destroy()
        this.mescroll = null
    },
    methods: {
        async upCallback(page, mescroll) {
            if (this.mescroll !== mescroll) return
            if (!this.communityInfo) {
                mescroll.endSuccess(0)
                return
            }
            const pageNo = page.num
            const pageSize = page.size
            this.membersRequest?.abort()
            const request = new AbortController()
            this.membersRequest = request
            try {
                const params = { page_no: pageNo, page_size: pageSize, status: 1 }
                const endpoint = this.readOnly
                    ? `/api/community/org/communities/${this.communityInfo.id}/members`
                    : '/api/community/members'
                const [res] = await Promise.all([
                    this.$http.get(endpoint, params, { signal: request.signal }),
                    pageNo === 1 && mescroll.isDownScrolling ? this.refreshCommunity() : null,
                ])
                if (request.signal.aborted || this.mescroll !== mescroll) return
                const members = res.data?.members
                if (res.code !== 200 || !Array.isArray(members)) {
                    throw new Error('社区成员列表响应格式不匹配')
                }
                this.members = pageNo === 1 ? members : this.members.concat(members)
                this.hasLoadedMembers = true
                await this.$nextTick()
                if (!request.signal.aborted && this.mescroll === mescroll) {
                    mescroll.endSuccess(members.length)
                }
            } catch (error) {
                if (request.signal.aborted || this.mescroll !== mescroll) return
                console.log('我的社区成员列表加载失败', error?.status || error?.message)
                mescroll.endErr()
                if (!error?.status) this.$toast(this.$t('加载失败'))
            } finally {
                if (this.membersRequest === request) this.membersRequest = null
            }
        },
        reloadMembers() {
            if (!this.mescroll) return
            // 成员总数和分页位置都会变化，从第一页重新同步。
            const isPullRefreshing = this.mescroll.isDownScrolling
            this.mescroll.setScrollTop(0)
            this.mescroll.resetUpScroll()
            if (!isPullRefreshing) this.refreshCommunity()
        },
        canRemoveMember(member) {
            return !this.readOnly && !!this.communityInfo && this.canManage && member.role === 3 && member.user_id > 0
        },
        async removeMember(member) {
            if (this.kickRequest || !this.canRemoveMember(member)) return
            const request = new AbortController()
            this.kickRequest = request
            try {
                const confirmed = await this.$dialog.confirm({
                    title: this.$t('移出社区'),
                    message: this.$t('确认将 {account} 移出社区？', { account: member.email || member.address || '--' }),
                    confirmButtonText: this.$t('确认'),
                    cancelButtonText: this.$t('取消'),
                    allowHtml: false,
                }).then(() => true, () => false)
                if (!confirmed || request.signal.aborted || !this.canRemoveMember(member)) return

                const res = await this.$http.post('/api/community/kick', { user_ids: [member.user_id] }, {
                    signal: request.signal,
                })
                if (request.signal.aborted || res.code !== 200) return
                if (!Array.isArray(res.data) || res.data.length) throw new Error('移出社区响应格式不匹配')

                this.members = this.members.filter(item => item.id !== member.id)
                this.$messageTip.success(this.$t('成员已移出社区'))
                this.reloadMembers()
            } catch (error) {
                if (request.signal.aborted) return
                console.log('移出社区失败', error?.status || error?.message)
                if (!error?.status) {
                    this.$toast(this.$t('操作结果未确认，正在刷新列表'))
                    this.reloadMembers()
                }
            } finally {
                if (this.kickRequest === request) this.kickRequest = null
            }
        },
    },
}
</script>

<style scoped lang="less">
.my-community {
    background: #01050C;
    color: var(--app-text);

    h1, h2, h3, p, dl, dd {
        margin: 0;
    }

    h2 {
        font-weight: 500;
        font-size: 32px;
        line-height: 45px;
    }

    button {
        border: 0;
        border-radius: 999px;
        background: var(--app-primary);
        color: inherit;
        font-family: inherit;
    }

    .my-community-scroll {
        position: absolute;
        inset: 0;
        height: auto;
        overflow: hidden auto;
        overscroll-behavior: contain;
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .my-community-content {
        min-height: 100%;
        padding: 30px;
        background: url('~@img/community/hero-background.png') center calc(-29px - var(--community-header-height)) / 750px 880px no-repeat;
    }

    .community-profile {
        .profile-header {
            gap: 24px;
        }

        .profile-cover {
            flex: 0 0 auto;
            width: 220px;
            height: 220px;
            border: 2px solid rgba(255, 255, 255, 0.20);
            border-radius: 32px;
            object-fit: cover;
        }

        .profile-info {
            flex: 1;
            min-width: 0;
            padding-top: 8px;
        }

        .profile-name {
            flex-wrap: wrap;
            gap: 12px;

            h1 {
                max-width: 100%;
                margin-right: 6px;
                font-size: 40px;
                font-weight: 500;
                line-height: 48px;
                overflow-wrap: anywhere;
            }

            img {
                width: 52px;
                height: 52px;
            }

            .profile-new-members {
                position: relative;
                flex: 0 0 auto;
                width: 52px;
                height: 52px;
                padding: 0;
                background: transparent;
                cursor: pointer;

                img {
                    display: block;
                }

                &.has-pending::after {
                    content: '';
                    position: absolute;
                    top: 3px;
                    right: 3px;
                    width: 10px;
                    height: 10px;
                    border-radius: 50%;
                    background: #f00;
                }
            }
        }

        .profile-ceo {
            margin-top: 8px;
            font-size: 28px;
            line-height: 39px;
            overflow-wrap: anywhere;
        }

        .profile-members {
            display: flex;
            align-items: flex-end;
            gap: 12px;
            margin-top: 28px;
            font-size: 24px;
            line-height: 34px;

            .profile-member-count {
                flex: 1;
                min-width: 0;
                overflow-wrap: anywhere;
            }

            .profile-board-entry {
                flex-shrink: 0;
                gap: 8px;
                min-height: 58px;
                max-width: 55%;
                margin: 0 -30px 0 0;
                padding: 4px 22px 4px 16px;
                border-radius: 999px 0 0 999px;
                font-size: 24px;
                line-height: 34px;
                cursor: pointer;

                span {
                    min-width: 0;
                    overflow-wrap: anywhere;
                }

                .profile-board-crown {
                    flex: 0 0 auto;
                    width: 46px;
                    height: 46px;
                    object-fit: contain;
                }

                .profile-board-arrow {
                    flex: 0 0 auto;
                    width: 18px;
                    height: 18px;
                    opacity: 0.5;
                }
            }
        }

        .profile-description {
            margin-top: 20px;
            color: rgba(255, 255, 255, 0.60);
            font-size: 24px;
            line-height: 34px;
            overflow-wrap: anywhere;
        }
    }

    .my-community-broadcasts {
        margin-top: 24px;
    }

    .community-performance {
        margin-top: 40px;

        .performance-track {
            height: 14px;
            overflow: hidden;
            margin-top: 24px;
            border-radius: 999px;
            background: var(--app-surface);

            span {
                display: block;
                height: 100%;
                border-radius: inherit;
                background: linear-gradient(90deg, var(--app-primary), #00FFE6);
            }
        }

        .performance-progress {
            gap: 16px;
            margin-top: 20px;
            color: var(--app-text-muted);
            font-size: 24px;
            line-height: 36px;

            .performance-target {
                gap: 10px;
                text-align: right;

                strong {
                    color: var(--app-text);
                    font-weight: inherit;
                }

                img {
                    width: 32px;
                    height: 32px;
                }
            }
        }

        .community-score {
            position: relative;
            min-height: 226px;
            margin-top: 30px;
            padding: 30px;
            border-radius: 32px;
            background: var(--app-surface) url('~@img/community/my-community/score-glow.svg') right center / 463px 226px no-repeat;

            h3 {
                position: relative;
                z-index: 1;
                max-width: 70%;
                font-size: 32px;
                font-weight: 500;
                line-height: 39px;
            }

            .score-summary {
                position: relative;
                z-index: 1;
                gap: 20px;
                max-width: 75%;
                margin-top: 20px;
                font-size: 32px;
                font-weight: 600;
                line-height: 44px;

                strong {
                    color: #B7FF2D;
                    font-size: 88px;
                    line-height: 107px;
                }

                .score-entry {
                    gap: 10px;
                    min-height: 56px;
                    padding: 4px 20px;
                    font-size: 24px;
                    font-weight: 600;
                    line-height: 34px;
                    cursor: pointer;

                    img {
                        width: 20px;
                        height: 20px;
                    }
                }
            }

            .score-medal {
                position: absolute;
                top: 30px;
                right: 30px;
                width: 160px;
                height: 160px;
                pointer-events: none;
            }
        }

        .performance-metrics {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            margin-top: 30px;
            text-align: center;

            div {
                position: relative;
                display: flex;
                flex-direction: column;
                gap: 10px;
                padding: 0 8px;

                & + div::before {
                    position: absolute;
                    top: 30px;
                    left: 0;
                    width: 1px;
                    height: 110px;
                    background: var(--app-surface);
                    content: '';
                }
            }

            dt {
                order: 1;
                color: var(--app-text-muted);
                font-size: 22px;
                line-height: 30px;
                overflow-wrap: anywhere;
            }

            dd {
                display: grid;
                justify-items: center;
                gap: 10px;
                font-size: 30px;
                line-height: 40px;
                overflow-wrap: anywhere;

                img {
                    width: 72px;
                    height: 72px;
                }
            }
        }
    }

    .community-members {
        margin-top: 40px;

        h2 {
            margin-bottom: 24px;
        }

        .member-card {
            padding: 22px 30px 30px;
            border-radius: 32px;
            background: var(--app-surface);

            & + .member-card {
                margin-top: 20px;
            }

            .member-header {
                min-height: 56px;
                gap: 12px;

                h3 {
                    font-size: 28px;
                    font-weight: 600;
                    line-height: 40px;
                    overflow-wrap: anywhere;
                }

                .member-badge {
                    flex-shrink: 0;
                    gap: 8px;
                    padding: 8px 20px 8px 12px;
                    border: 1px solid var(--app-surface);
                    border-radius: 999px;
                    background: var(--app-surface);
                    font-size: 24px;
                    font-weight: 700;

                    img {
                        width: 40px;
                        height: 40px;
                    }
                }

                .member-remove {
                    flex-shrink: 0;
                    gap: 8px;
                    padding: 8px 20px;
                    border: 1px solid rgba(255, 45, 45, 0.18);
                    border-radius: 999px;
                    background: rgba(255, 45, 45, 0.1);
                    color: #FF2D2D;
                    font-size: 24px;
                    cursor: pointer;

                    &:disabled {
                        opacity: 0.6;
                        cursor: default;
                    }
                }
            }

            .member-joined {
                margin-top: 6px;
                color: var(--app-text-muted);
                font-size: 24px;
                line-height: 34px;
            }

            dl {
                display: grid;
                gap: 20px;
                margin-top: 28px;
                padding-top: 28px;
                border-top: 1px solid var(--app-surface);
                font-size: 24px;
                line-height: 36px;

                dt, dd span {
                    color: var(--app-text-muted);
                }

                dd {
                    text-align: right;
                }
            }
        }
    }
}
</style>
