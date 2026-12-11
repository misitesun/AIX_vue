<template>
    <section v-if="broadcasts.length" class="community-broadcasts" :aria-label="$t('社区直播')">
        <article
            v-for="live in broadcasts"
            :key="live.type"
            class="broadcast-card"
            :class="[live.type, { 'broadcast-card-compact': pairedBroadcastLevels.includes(live.level) }]"
        >
            <header class="broadcast-header df-aic-jusb">
                <div class="broadcast-badge df-aic">
                    <img class="broadcast-icon" src="@img/community/my-community/broadcast.svg" alt="" />
                    <span class="live-badge df-aic">
                        <img :src="live.icon" alt="" />
                        LIVE
                    </span>
                </div>
                <span v-if="live.recommended" class="live-recommendation df-aic">
                    <img src="@img/community/my-community/live-recommend.svg" alt="" />
                    {{ $t('建议全员观看') }}
                </span>
            </header>
            <h2>{{ live.heading }}</h2>
            <div class="broadcast-detail">
                <div>
                    <h3 v-if="live.topic">{{ live.topic }}</h3>
                    <p>{{ live.schedule }}</p>
                </div>
                <button
                    class="broadcast-entry df-aic-jucen"
                    type="button"
                    :disabled="!live.started || !(live.joinLink || live.joinQr)"
                    @click="openBroadcast(live)"
                >
                    <img v-if="live.started" src="@img/community/my-community/join-live.svg" alt="" />
                    <img v-else src="@img/community/my-community/clock.svg" alt="" />
                    <span>{{ $t(live.started ? '进入直播' : '待开始') }}</span>
                </button>
            </div>
        </article>
    </section>
</template>

<script>
import platformVideo from '@img/community/my-community/video-purple.svg'
import directorVideo from '@img/community/my-community/video-amber.svg'
import communityVideo from '@img/community/my-community/video-blue.svg'

const platformLevel = 4
const pairedLevels = [2, 1]
const broadcastThemes = [
    { level: platformLevel, type: 'platform-live', icon: platformVideo, recommended: true },
    { level: 3, type: 'director-live', icon: directorVideo },
    { level: 2, type: 'council-live', icon: communityVideo },
    { level: 1, type: 'member-live', icon: communityVideo },
]

function parseTrainingTime(value) {
    return Date.parse(value?.replace(' ', 'T'))
}

function formatTrainingTime(value) {
    const parts = /^\d{4}-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(value)
    return parts ? `${parts[1]}/${parts[2]} ${parts[3]}` : value || '--'
}

export default {
    name: 'CommunityBroadcasts',
    props: {
        trainings: {
            type: Array,
            default: () => [],
        },
        levels: {
            type: Array,
            default: () => broadcastThemes.map(theme => theme.level),
        },
    },
    data() {
        return {
            broadcastTime: Date.now(),
            broadcastTimer: null,
        }
    },
    computed: {
        themes() {
            return broadcastThemes.filter(theme => this.levels.includes(theme.level))
        },
        scheduledTrainings() {
            return (this.trainings || [])
                .filter(training => this.levels.includes(training.level))
                .map(training => ({
                    training,
                    start: parseTrainingTime(training.start_at),
                    end: parseTrainingTime(training.end_at),
                }))
                .filter(({ start, end }) => start < end)
                .sort((a, b) => a.start - b.start)
        },
        broadcasts() {
            const now = this.broadcastTime
            return this.themes.reduce((cards, theme) => {
                const scheduled = this.scheduledTrainings.find(({ training, end }) => training.level === theme.level && now < end)
                if (!scheduled) return cards

                const started = scheduled.start <= now
                const { title, start_at: startAt, end_at: endAt, join_link: joinLink, join_qr: joinQr } = scheduled.training
                const platformHeading = started ? '平台直播已开始' : '平台直播即将开始'
                cards.push({
                    ...theme,
                    heading: theme.level === platformLevel ? this.$t(platformHeading) : title,
                    topic: theme.level === platformLevel ? title : '',
                    schedule: `${formatTrainingTime(startAt)} - ${formatTrainingTime(endAt)}`,
                    started,
                    joinLink,
                    joinQr,
                })
                return cards
            }, [])
        },
        pairedBroadcastLevels() {
            // 理事和社区直播都有记录时并排展示，只有其中一项时保留整行卡片。
            const hasBoth = pairedLevels.every(level => this.broadcasts.some(card => card.level === level))
            return hasBoth ? pairedLevels : []
        },
    },
    watch: {
        scheduledTrainings: {
            immediate: true,
            handler: 'updateBroadcastTime',
        },
    },
    beforeDestroy() {
        clearTimeout(this.broadcastTimer)
    },
    methods: {
        updateBroadcastTime() {
            clearTimeout(this.broadcastTimer)
            this.broadcastTime = Date.now()

            const now = this.broadcastTime
            const nextTime = this.scheduledTrainings.reduce((next, { start, end }) => {
                if (now < start) return Math.min(next, start)
                if (now < end) return Math.min(next, end)
                return next
            }, Infinity)
            if (Number.isFinite(nextTime)) {
                this.broadcastTimer = setTimeout(this.updateBroadcastTime, Math.min(nextTime - now, 2147483647))
            }
        },
        openBroadcast({ started, joinLink, joinQr }) {
            if (started && (joinLink || joinQr)) {
                this.$emit('open-live-join', { joinLink, joinQr })
            }
        },
    },
}
</script>

<style scoped lang="less">
.community-broadcasts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;

    .broadcast-card {
        position: relative;
        grid-column: 1 / -1;
        min-width: 0;
        min-height: 206px;
        padding: 22px 22px 24px;
        overflow: hidden;
        border: 2px solid var(--app-primary);
        border-radius: 40px;
        background-color: #0A1429;
        background-image: var(--broadcast-cover), linear-gradient(209deg, rgba(51, 88, 187, 0.30), rgba(51, 88, 187, 0.10));
        background-position: right center, center;
        background-size: auto calc(100% + 4px), cover;
        background-repeat: no-repeat;
        box-shadow: inset 0 0 40px rgba(17, 91, 229, 0.40);
        --live-accent: #508DFF;

        h2, h3, p {
            margin: 0;
        }

        .broadcast-header {
            flex-wrap: wrap;
            gap: 8px;
        }

        .broadcast-badge {
            gap: 12px;
        }

        .broadcast-icon {
            width: 40px;
            height: 40px;
        }

        .live-badge {
            gap: 10px;
            padding: 4px 20px;
            border: 1px solid var(--badge-color, #005AFF);
            border-radius: 999px;
            background: var(--badge-background, rgba(0, 90, 255, 0.20));
            box-shadow: inset 0 0 10px var(--badge-color, #005AFF);
            font-size: 24px;
            font-style: italic;
            font-weight: 600;
            line-height: 36px;

            img {
                width: 26px;
                height: 26px;
            }
        }

        .live-recommendation {
            gap: 8px;
            padding: 4px 12px;
            border-radius: 999px;
            background: rgba(0, 0, 0, 0.80);
            color: #FF9900;
            font-size: 24px;
            line-height: 36px;

            img {
                width: 24px;
                height: 24px;
            }
        }

        h2 {
            margin-top: 14px;
            background: linear-gradient(180deg, #FFF 36%, var(--title-color, #83AEFF));
            background-clip: text;
            color: transparent;
            font-size: 36px;
            font-weight: 700;
            line-height: 50px;
        }

        .broadcast-detail {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;

            h3 {
                margin-bottom: 4px;
                font-size: 28px;
                font-weight: 500;
                line-height: 42px;
            }

            p {
                color: var(--live-accent);
                font-size: 24px;
                line-height: 36px;
            }
        }

        .broadcast-entry {
            flex-shrink: 0;
            gap: 10px;
            min-height: 72px;
            margin-top: -30px;
            padding: 10px 30px;
            border: 0;
            border-radius: 999px;
            background: var(--app-primary);
            color: inherit;
            font-family: inherit;
            font-size: 28px;
            font-weight: 600;
            line-height: 38px;

            img {
                width: 26px;
                height: 26px;
            }
        }

        &.platform-live {
            --broadcast-cover: url('~@img/community/my-community/platform-live.png');
            --live-accent: #EC3BC6;
            --title-color: #B483FF;
            --badge-color: #EC3BC6;
            --badge-background: rgba(236, 59, 198, 0.20);

            min-height: 316px;
            padding: 28px 18px 18px;
            border-color: rgba(255, 255, 255, 0.20);
            background-size: cover;
            box-shadow: inset 0 4px 40px rgba(217, 0, 255, 0.25);

            .broadcast-header,
            h2 {
                margin-right: 10px;
                margin-left: 10px;
            }

            h2 {
                margin-top: 8px;
                margin-bottom: 10px;
                font-size: 52px;
                line-height: 78px;
            }

            .broadcast-detail {
                padding: 16px 18px;
                border: 1px solid rgba(255, 255, 255, 0.40);
                border-radius: 20px;
                background: rgba(0, 0, 0, 0.24);
                backdrop-filter: blur(10px);

                > div {
                    min-width: 0;
                    overflow-wrap: anywhere;
                }
            }

            .broadcast-entry {
                margin-top: 0;
                border: 2px solid #EC3BC6;
                background: rgba(40, 0, 63, 0.60);
                box-shadow: inset 0 0 20px #EC3BC6;
            }
        }

        &.director-live {
            --broadcast-cover: url('~@img/community/my-community/director-live.png');
            --live-accent: #FF9900;
            --title-color: #FFCD83;
            --badge-color: #EC973B;
            --badge-background: rgba(236, 151, 59, 0.20);

            min-height: 240px;
            padding: 26px 20px 20px 28px;
            border: 1px solid rgba(255, 231, 123, 0.50);
            background-size: cover;
            box-shadow: none;

            h2 {
                margin-top: 16px;
                font-size: 48px;
                line-height: 72px;
            }

            .broadcast-entry {
                border: 2px solid #ECCC3B;
                background: #000;
            }
        }

        &.council-live {
            --broadcast-cover: url('~@img/community/my-community/council-live.png');
        }

        &.member-live {
            --broadcast-cover: url('~@img/community/my-community/member-live.png');
        }

        &.broadcast-card-compact {
            --broadcast-cover: none;

            grid-column: auto;
            display: flex;
            flex-direction: column;
            min-height: 288px;
            overflow-wrap: anywhere;

            .broadcast-detail {
                flex: 1;
                flex-direction: column;
                align-items: flex-start;
                gap: 14px;
            }

            .broadcast-entry {
                max-width: 100%;
                margin: 0;
            }
        }
    }
}
</style>
