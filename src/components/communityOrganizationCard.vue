<template>
    <article class="board-record community-record">
        <header class="record-heading">
            <img v-if="community.logo" class="record-cover" :src="community.logo" alt="" />
            <span v-else class="record-cover record-cover-placeholder df-aic-jucen">--</span>
            <div class="record-identity">
                <h3>{{ community.name || '--' }}</h3>
                <p>CEO {{ community.email || community.address || '--' }}</p>
                <div class="record-members">
                    {{ $t('社区人数') }} {{ displayValue(community.member_count) }}/{{ displayValue(community.community_max_num) }}
                </div>
            </div>
        </header>
        <dl class="record-metadata">
            <div>
                <dt>{{ $t('社区日业绩') }}</dt>
                <dd>{{ displayValue(community.kpi) }}<span>/{{ displayValue(community.daily_require, 'USDT') }}</span></dd>
            </div>
            <div><dt>{{ $t('创建时间') }}</dt><dd class="record-date">{{ community.created_at || '--' }}</dd></div>
        </dl>
        <button
            type="button"
            class="record-open"
            :aria-label="community.name || $t('名下社区')"
            :disabled="!community.id"
            @click="$emit('open', community.id)"
        >
            <img class="record-arrow" src="@img/community/board-home-card-arrow.svg" alt="" />
        </button>
    </article>
</template>

<script>
export default {
    name: 'CommunityOrganizationCard',
    props: {
        community: {
            type: Object,
            required: true,
        },
    },
    methods: {
        displayValue(value, unit) {
            if (value == null || value === '') return '--'
            return unit ? `${value} ${unit}` : value
        },
    },
}
</script>

<style scoped lang="less">
.community-record {
    position: relative;
    margin-bottom: 20px;
    padding: 30px;
    border-radius: 32px;
    background: var(--app-surface);

    &:last-child {
        margin-bottom: 0;
    }

    h3, p, dl, dd {
        margin: 0;
    }

    .record-heading {
        display: flex;
        gap: 20px;
        padding-right: 66px;

        .record-cover {
            flex: 0 0 auto;
            width: 132px;
            height: 132px;
            border-radius: 24px;
            object-fit: cover;

            &.record-cover-placeholder {
                background: var(--app-surface);
                color: var(--app-text-muted);
            }
        }

        .record-identity {
            min-width: 0;
            overflow-wrap: anywhere;

            h3 {
                font-size: 32px;
                font-weight: 500;
                line-height: 39px;
            }

            p {
                margin-top: 12px;
                color: var(--app-text-muted);
                font-size: 24px;
                line-height: 34px;
            }

            .record-members {
                margin-top: 13px;
                font-size: 24px;
                line-height: 32px;
            }
        }
    }

    .record-metadata {
        display: grid;
        gap: 20px;
        margin-top: 24px;
        padding-top: 24px;
        border-top: 1px solid var(--app-surface);
        font-size: 24px;
        line-height: 36px;

        div {
            display: flex;
            justify-content: space-between;
            gap: 12px;
        }

        dt, dd span, .record-date {
            color: var(--app-text-muted);
        }

        dd {
            min-width: 0;
            text-align: right;
            overflow-wrap: anywhere;
        }
    }

    .record-open {
        position: absolute;
        inset: 0;
        padding: 0;
        border: 0;
        border-radius: inherit;
        background: transparent;
        cursor: pointer;

        &:disabled {
            cursor: default;
        }

        &:focus-visible {
            outline: 2px solid var(--app-primary-light);
        }

        .record-arrow {
            position: absolute;
            top: 30px;
            right: 30px;
            width: 52px;
            height: 52px;
        }
    }
}
</style>
