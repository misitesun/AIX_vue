<template>
    <div class="community-review-page">
        <van-nav-bar
            :title="$t('社区审核')"
            :fixed="true"
            :placeholder="true"
            :border="false"
            z-index="99"
            @click-left="$emit('back')"
        >
            <template #left>
                <img class="review-back" src="@img/community/review-back.svg" :alt="$t('返回')" />
            </template>
        </van-nav-bar>

        <main v-if="record" class="review-content">
            <p class="review-message" :class="{ rejected: isRejected }">
                {{ $t(isRejected ? '创建社区已被驳回，请重新提交' : '正在审核中，请耐性等待...') }}
            </p>

            <article class="review-card">
                <header class="review-card-header">
                    <img :src="record.community.cover" alt="" />
                    <div class="review-card-identity">
                        <h2>{{ record.community.name }}</h2>
                        <p>CEO {{ record.ceo || '--' }}</p>
                        <p class="review-dean">{{ $t('院长') }} {{ record.community.dean_account || '--' }}</p>
                    </div>
                </header>

                <section class="review-description">
                    <h3>{{ $t('社区介绍') }}</h3>
                    <p>{{ record.community.description || '--' }}</p>
                </section>

                <dl class="review-metadata">
                    <div v-if="isRejected">
                        <dt>{{ $t('驳回原因') }}</dt>
                        <dd class="review-reason">{{ record.rejection_reason || '--' }}</dd>
                    </div>
                    <div>
                        <dt>{{ $t('申请时间') }}</dt>
                        <dd>{{ record.submitted_at || '--' }}</dd>
                    </div>
                </dl>
            </article>

            <button v-if="isRejected" type="button" class="common-btn review-retry" @click="$emit('retry')">
                {{ $t('重新创建社区') }}
            </button>
        </main>
        <no-data v-else />
    </div>
</template>

<script>
import previewCover from '@img/community/creation-review-cover.png'

const pendingPreview = {
    status: 'pending',
    community: {
        name: '创作者社区',
        cover: previewCover,
        dean_account: '1982231456@qq.com',
        description: '汇聚全球社区力量，构建开放、协作、共享的数字算力生态。通过资源共享、技术交流与社区协作，连接更多合作伙伴，共同探索 AI 算力发展的新机遇',
    },
    ceo: '1322137465@qq.com',
    submitted_at: '2025.08.24 12:23:48',
}

const rejectedPreview = {
    ...pendingPreview,
    status: 'rejected',
    rejection_reason: '原因内容原因内容原因内容原因内容',
}

export default {
    name: 'CommunityReview',
    props: {
        review: {
            type: Object,
            default: null,
        },
    },
    computed: {
        record() {
            // 显式预览入口使用设计稿数据，正常入口展示本次提交记录。
            if (this.$route.query.preview === 'pending') return pendingPreview
            if (this.$route.query.preview === 'rejected') return rejectedPreview
            return this.review
        },
        isRejected() {
            return this.record?.status === 'rejected'
        },
    },
}
</script>

<style scoped lang="less">
.community-review-page {
    width: 750px;
    max-width: 100%;
    margin: 0 auto;
    background: #01050C;
    color: var(--app-text);

    /deep/ .van-nav-bar__placeholder,
    /deep/ .van-nav-bar__content {
        height: 108px;
    }

    /deep/ .van-nav-bar {
        width: 750px;
        max-width: 100%;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.6) !important;
        backdrop-filter: none !important;

        .van-nav-bar__title {
            max-width: 70%;
            font-size: 32px;
            font-weight: 600;
            line-height: 45px;
        }

        .van-nav-bar__left {
            left: 30px;
            padding: 0;
        }
    }

    .review-back {
        display: block;
        width: 52px;
        height: 52px;
    }

    .review-content {
        padding: 20px 30px calc(40px + env(safe-area-inset-bottom, 0px));

        .review-message {
            margin: 0 0 30px;
            color: #FFAC00;
            font-size: 28px;
            font-weight: 600;
            line-height: 39px;

            &.rejected {
                color: #F52C2D;
            }
        }

        .review-card {
            padding: 30px;
            border-radius: 32px;
            background: var(--app-surface);
            backdrop-filter: blur(10px);

            .review-card-header {
                display: flex;
                align-items: flex-start;
                gap: 20px;

                img {
                    display: block;
                    flex: 0 0 auto;
                    width: 132px;
                    height: 132px;
                    border-radius: 24px;
                    object-fit: cover;
                }

                .review-card-identity {
                    min-width: 0;
                    overflow-wrap: anywhere;

                    h2 {
                        margin: 0;
                        font-size: 32px;
                        font-weight: 500;
                        line-height: 39px;
                    }

                    p {
                        margin: 12px 0 0;
                        font-size: 24px;
                        line-height: 34px;
                    }

                    .review-dean {
                        color: var(--app-text-muted);
                    }
                }
            }

            .review-description {
                margin-top: 30px;

                h3 {
                    margin: 0 0 20px;
                    font-size: 28px;
                    font-weight: 400;
                    line-height: 39px;
                }

                p {
                    margin: 0;
                    color: var(--app-text-muted);
                    font-size: 24px;
                    line-height: 34px;
                    white-space: pre-wrap;
                    overflow-wrap: anywhere;
                }
            }

            .review-metadata {
                display: grid;
                gap: 20px;
                margin: 30px 0 0;
                padding-top: 30px;
                border-top: 1px solid rgba(255, 255, 255, 0.12);
                color: var(--app-text-muted);
                font-size: 24px;
                line-height: 36px;

                div {
                    display: flex;
                    justify-content: space-between;
                    gap: 20px;
                }

                dt {
                    flex: 0 0 auto;
                }

                dd {
                    min-width: 0;
                    margin: 0;
                    text-align: right;
                    overflow-wrap: anywhere;
                }

                .review-reason {
                    color: #FF2D2D;
                }
            }
        }

        .review-retry {
            display: block;
            width: 100%;
            min-height: 88px;
            margin-top: 40px;
            padding: 10px 20px;
            border: 0;
            box-shadow: none;
            font: inherit;
            font-size: 28px;
            font-weight: 600;
            line-height: 39px;
        }
    }
}
</style>
