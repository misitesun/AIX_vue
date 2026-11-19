<template>
    <div class="deposit-orders-page">
        <!-- 公共模块：固定顶部返回导航，H5 页面不重复实现系统状态栏 -->
        <van-nav-bar
            :title="$t('授权订单')"
            :fixed="true"
            :placeholder="true"
            :border="false"
            z-index="99"
            @click-left="$go(1, 1)"
        >
            <template #left>
                <span class="deposit-orders-back df-aic-jucen">
                    <van-icon name="arrow-left" size="14" color="#fff" />
                </span>
            </template>
        </van-nav-bar>

        <!-- 页面主体：状态筛选与入金订单分页列表 -->
        <mescroll-vue
            ref="mescroll"
            class="deposit-orders-scroll"
            :up="mescrollUp"
            @init="mescrollInit"
        >
            <main class="deposit-orders-content">
                <!-- 模块一：订单状态筛选 -->
                <header class="deposit-order-list-heading df-aic-jusb">
                    <h1 class="deposit-order-list-title">{{ $t('订单列表') }}</h1>
                    <div class="deposit-order-tabs" role="tablist">
                        <button
                            v-for="tab in statusTabs"
                            :key="tab.value"
                            type="button"
                            role="tab"
                            class="deposit-order-tab"
                            :class="{ active: activeStatus === tab.value }"
                            :aria-selected="activeStatus === tab.value"
                            @click="changeStatus(tab.value)"
                        >
                            <img
                                v-if="activeStatus === tab.value"
                                src="@img/node-order-active-dot.svg"
                                alt=""
                                class="deposit-order-tab-dot"
                            />
                            <span>{{ $t(tab.label) }}</span>
                        </button>
                    </div>
                </header>

                <!-- 模块二：入金订单列表 -->
                <section class="deposit-order-list-section">
                    <div v-if="orders.length" class="deposit-order-list">
                        <article v-for="order in orders" :key="order.id" class="deposit-order-card">
                            <div class="deposit-order-plan">
                                <img src="@img/home-plan-badge.png" alt="" class="deposit-order-plan-icon" />
                                <span>{{ order.productName }}</span>
                            </div>
                            <time class="deposit-order-time">{{ order.createdAt }}</time>

                            <div class="deposit-order-income-label">{{ $t('总收益(USDT)') }}</div>
                            <div class="deposit-order-income-value">{{ order.totalIncome }}</div>

                            <div class="deposit-order-metrics">
                                <div class="deposit-order-metric">
                                    <div class="deposit-order-metric-value">{{ order.principal }}</div>
                                    <div class="deposit-order-metric-label">{{ $t('本金(USDT)') }}</div>
                                </div>
                                <div class="deposit-order-metric">
                                    <div class="deposit-order-metric-value deposit-order-metric-value-today">
                                        {{ order.todayIncome }}
                                    </div>
                                    <div class="deposit-order-metric-label">{{ $t('今日收益(USDT)') }}</div>
                                </div>
                                <div class="deposit-order-metric">
                                    <div class="deposit-order-metric-value">
                                        {{ order.elapsedDays }}/{{ order.cycleDays }}{{ $t('天') }}
                                    </div>
                                    <div class="deposit-order-metric-label">{{ $t('周期') }}</div>
                                </div>
                            </div>

                            <div
                                v-if="order.reinvest_from_id > 0 || Number(order.gift_amount) > 0"
                                class="deposit-order-details"
                            >
                                <div v-if="order.reinvest_from_id > 0" class="deposit-order-reinvest-label">
                                    {{ $t('复投订单') }}
                                </div>
                                <div v-if="Number(order.gift_amount) > 0" class="deposit-order-gift">
                                    <span>{{ $t('赠送本金') }}</span>
                                    <span class="deposit-order-gift-value">{{ order.gift_amount }} USDT</span>
                                </div>
                            </div>

                            <div v-if="hasManualRedeem(order)" class="deposit-order-redeem">
                                <span v-if="order.redeem_status == 1" class="deposit-order-redeem-status">
                                    {{ $t('审核中') }}
                                </span>
                                <span v-else-if="order.redeem_status == 2" class="deposit-order-redeem-status">
                                    {{ $t('已赎回') }}
                                </span>
                                <span v-else-if="order.redeem_status == 4" class="deposit-order-redeem-status">
                                    {{ $t('已复投') }}
                                </span>
                                <div v-else-if="order.redeem_status == 3" class="deposit-order-redeem-rejection">
                                    <span class="deposit-order-redeem-status rejected">{{ $t('已驳回') }}</span>
                                    <p v-if="order.redeem_reason" class="deposit-order-redeem-reason">
                                        {{ $t('驳回原因') }}：{{ order.redeem_reason }}
                                    </p>
                                </div>
                                <template v-if="canActOnMaturedOrder(order)">
                                    <p
                                        v-if="order.product && Number(order.product.reinvest_gift_rate) > 0"
                                        class="deposit-order-reinvest-rate"
                                    >
                                        {{ $t('复投赠送本金的 {rate}%', { rate: order.product.reinvest_gift_rate }) }}
                                    </p>
                                    <div class="deposit-order-actions">
                                        <button
                                            type="button"
                                            class="deposit-order-action-button redeem"
                                            :disabled="pendingOrderAction !== null"
                                            @click="confirmOrderAction(order, 'redeem')"
                                        >
                                            {{ $t(isSubmitting(order, 'redeem') ? '提交中' : (order.redeem_status == 3 ? '重新申请' : '申请赎回')) }}
                                        </button>
                                        <button
                                            type="button"
                                            class="deposit-order-action-button"
                                            :disabled="pendingOrderAction !== null"
                                            @click="confirmOrderAction(order, 'reinvest')"
                                        >
                                            {{ $t(isSubmitting(order, 'reinvest') ? '提交中' : '复投') }}
                                        </button>
                                    </div>
                                </template>
                                <div v-if="order.redeem_apply_at" class="deposit-order-redeem-time">
                                    {{ $t('申请时间') }}：{{ order.redeem_apply_at }}
                                </div>
                                <div v-if="order.redeem_audit_at" class="deposit-order-redeem-time">
                                    {{ $t('审核时间') }}：{{ order.redeem_audit_at }}
                                </div>
                            </div>
                        </article>
                    </div>
                    <no-data v-else></no-data>
                </section>
            </main>
        </mescroll-vue>
    </div>
</template>

<script>
import { Toast } from 'vant'

export default {
    name: 'DepositOrders',
    data() {
        return {
            mescroll: null,
            activeStatus: 'ongoing',
            statusTabs: [
                { value: 'ongoing', label: '进行中' },
                { value: 'completed', label: '已完成' },
            ],
            mescrollUp: {
                callback: this.upCallback,
                page: {
                    num: 0,
                    size: 10,
                },
                noMoreSize: 5,
                htmlNodata: '',
                empty: {
                    use: false,
                },
            },
            orders: [],
            orderListRequestId: 0,
            pendingOrderAction: null,
        }
    },
    methods: {
        mescrollInit(mescroll) {
            this.mescroll = mescroll
        },
        changeStatus(status) {
            if (status === this.activeStatus) return
            this.activeStatus = status
            this.orders = []
            this.mescroll && this.mescroll.resetUpScroll()
        },
        async upCallback(page, mescroll) {
            const requestId = ++this.orderListRequestId
            const pageNo = page.num
            try {
                const res = await this.$http.get('/api/orders', {
                    status: this.activeStatus === 'ongoing' ? 1 : 0,
                    page_no: pageNo,
                    page_size: Math.min(page.size || 10, 20),
                })
                if (requestId !== this.orderListRequestId) return
                const source = res.code == 200 && res.data && Array.isArray(res.data.orders) ? res.data.orders : []
                const currentPageOrders = source.map(order => ({
                    id: order.id,
                    status: order.status,
                    product: order.product,
                    productName: order.product && order.product.name ? order.product.name : this.$t('无数据'),
                    createdAt: order.created_at,
                    totalIncome: order.release_amount,
                    principal: order.amount,
                    gift_amount: order.gift_amount,
                    todayIncome: order.today_amount,
                    elapsedDays: order.release_count,
                    cycleDays: order.output_count,
                    is_redem: order.is_redem,
                    is_manual_redeem: order.is_manual_redeem,
                    redeem_status: order.redeem_status,
                    redeem_reason: order.redeem_reason,
                    redeem_apply_at: order.redeem_apply_at,
                    redeem_audit_at: order.redeem_audit_at,
                    reinvest_from_id: order.reinvest_from_id,
                }))
                this.orders = pageNo === 1 ? currentPageOrders : this.orders.concat(currentPageOrders)
                await this.$nextTick()
                if (requestId === this.orderListRequestId) mescroll.endSuccess(source.length)
            } catch (error) {
                if (requestId !== this.orderListRequestId) return
                console.log('理财订单加载失败', error)
                mescroll.endErr()
            }
        },
        hasManualRedeem(order) {
            return [0, '0'].includes(order.status)
                && Number(order.is_redem) === 1
                && Number(order.is_manual_redeem) === 1
        },
        canActOnMaturedOrder(order) {
            return this.hasManualRedeem(order) && [0, '0', 3, '3'].includes(order.redeem_status)
        },
        isSubmitting(order, type) {
            const action = this.pendingOrderAction
            return action && action.submitting && action.orderId === order.id && action.type === type
        },
        async confirmOrderAction(order, type) {
            if (this.pendingOrderAction || !this.canActOnMaturedOrder(order)) return
            const isReinvest = type === 'reinvest'
            let message = isReinvest
                ? this.$t('确定用该订单的实付本金复投同一产品吗？')
                : this.$t('确定申请赎回该订单吗？审核通过后将退回本金。')
            const rate = order.product && order.product.reinvest_gift_rate
            if (isReinvest && rate !== undefined && rate !== null && rate !== '') {
                message += `\n${this.$t('复投赠送本金的 {rate}%', { rate })}`
            }
            this.pendingOrderAction = { orderId: order.id, type, submitting: false }
            try {
                const confirmed = await this.$dialog.confirm({
                    title: this.$t(isReinvest ? '确认复投' : '确认赎回'),
                    message,
                    allowHtml: false,
                    confirmButtonText: this.$t('确认'),
                    cancelButtonText: this.$t('取消'),
                    showCancelButton: true,
                }).then(() => true, () => false)
                if (!confirmed) return

                const currentOrder = this.orders.find(item => item.id === order.id)
                if (!currentOrder || !this.canActOnMaturedOrder(currentOrder)) return
                this.pendingOrderAction.submitting = true
                Toast.loading({
                    message: this.$t('提交中'),
                    forbidClick: true,
                    loadingType: 'spinner',
                    duration: 0,
                })
                const path = isReinvest ? '/api/orders/reinvest' : '/api/orders/redeem'
                const res = await this.$http.post(path, { order_id: order.id })
                if (res.code == 200) {
                    const updatedOrder = this.orders.find(item => item.id === order.id) || currentOrder
                    updatedOrder.redeem_status = isReinvest ? 4 : 1
                    updatedOrder.redeem_reason = ''
                    updatedOrder.redeem_apply_at = null
                    updatedOrder.redeem_audit_at = null
                    this.$messageTip.success(this.$t(isReinvest ? '复投成功' : '赎回申请已提交'))
                    this.mescroll && this.mescroll.resetUpScroll()
                }
            } catch (error) {
                console.log(isReinvest ? '理财订单复投失败' : '理财订单赎回申请失败', error)
                // HTTP 错误由全局拦截器提示；无响应的网络异常在页面补充提示。
                if (!error || !error.status) {
                    this.$messageTip.error(this.$t(isReinvest ? '复投结果未确认，请查看订单状态' : '赎回申请失败，请重试'))
                    if (isReinvest && this.mescroll) this.mescroll.resetUpScroll()
                }
            } finally {
                if (this.pendingOrderAction.submitting) Toast.clear()
                this.pendingOrderAction = null
            }
        },
    },
}
</script>

<style scoped lang="less">
.deposit-orders-page {
    width: 750px;
    min-height: 100vh;
    margin: 0 auto;
    background: #01050C;
    color: #FFFFFF;

    button {
        margin: 0;
        padding: 0;
        border: 0;
        outline: 0;
        appearance: none;
        -webkit-appearance: none;
        background: transparent;
        color: inherit;
        font: inherit;
    }

    // 顶部导航：统一使用设计稿 88px 高度的 Vant NavBar。
    /deep/ .van-nav-bar__placeholder,
    /deep/ .van-nav-bar,
    /deep/ .van-nav-bar__content {
        height: 88px;
    }

    /deep/ .van-nav-bar {
        background: rgba(0, 0, 0, 0.30) !important;
        backdrop-filter: blur(10px) !important;
        -webkit-backdrop-filter: blur(10px) !important;

        .van-nav-bar__title {
            max-width: 360px;
            font-size: 32px;
            font-weight: 400;
            line-height: 45px;
        }

        .van-nav-bar__left {
            left: 30px;
            padding: 0;
        }
    }

    .deposit-orders-back {
        width: 52px;
        height: 52px;
        border: 1px solid rgba(255, 255, 255, 0.10);
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.10);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
    }

    // 页面滚动区固定在顶部导航下方。
    .deposit-orders-scroll {
        position: fixed;
        z-index: 1;
        top: 88px;
        bottom: 0;
        left: 50%;
        width: 750px;
        height: auto;
        transform: translateX(-50%);
        background: #01050C;

        .deposit-orders-content {
            width: 750px;
            min-height: 100%;
            padding: 30px 30px 40px;
        }

        // 模块一：订单标题与状态筛选
        .deposit-order-list-heading {
            width: 690px;
            height: 45px;

            .deposit-order-list-title {
                margin: 0;
                font-size: 32px;
                font-weight: 400;
                line-height: 45px;
            }

            .deposit-order-tabs {
                display: flex;
                height: 45px;
                align-items: center;
                gap: 30px;

                .deposit-order-tab {
                    display: flex;
                    height: 45px;
                    align-items: center;
                    gap: 8px;
                    color: rgba(255, 255, 255, 0.80);
                    font-size: 28px;
                    line-height: 39px;
                    white-space: nowrap;

                    &.active {
                        color: #B7FF2D;
                        font-weight: 500;
                    }

                    .deposit-order-tab-dot {
                        width: 8px;
                        height: 8px;
                    }
                }
            }
        }

        // 模块二：入金订单卡片列表
        .deposit-order-list-section {
            width: 690px;

            .deposit-order-list {
                display: flex;
                flex-direction: column;
                margin-top: 26px;
                gap: 20px;

                .deposit-order-card {
                    position: relative;
                    width: 690px;
                    min-height: 364px;
                    border: 2px solid rgba(255, 255, 255, 0.10);
                    border-radius: 20px;
                    background: rgba(255, 255, 255, 0.10);

                    .deposit-order-plan {
                        position: absolute;
                        top: 22px;
                        left: 28px;
                        display: flex;
                        height: 56px;
                        padding: 10px 20px;
                        align-items: center;
                        gap: 10px;
                        border: 1px solid #1261F3;
                        border-radius: 999px;
                        color: #4C91FF;
                        font-size: 26px;
                        line-height: 36px;
                        white-space: nowrap;

                        .deposit-order-plan-icon {
                            width: 32px;
                            height: 32px;
                            object-fit: contain;
                        }
                    }

                    .deposit-order-time {
                        position: absolute;
                        top: 25px;
                        right: 28px;
                        color: rgba(255, 255, 255, 0.50);
                        font-family: "Poppins", "Avenir Next", "Helvetica Neue", sans-serif;
                        font-size: 24px;
                        font-style: normal;
                        line-height: 36px;
                        white-space: nowrap;
                    }

                    .deposit-order-income-label {
                        position: absolute;
                        top: 108px;
                        left: 28px;
                        color: rgba(255, 255, 255, 0.50);
                        font-size: 24px;
                        line-height: 36px;
                    }

                    .deposit-order-income-value {
                        position: absolute;
                        top: 150px;
                        left: 28px;
                        max-width: 630px;
                        overflow: hidden;
                        font-family: "Poppins", "Avenir Next", "Helvetica Neue", sans-serif;
                        font-size: 48px;
                        font-weight: 500;
                        line-height: 72px;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                    }

                    .deposit-order-metrics {
                        position: absolute;
                        top: 255px;
                        left: 28px;
                        display: grid;
                        width: 630px;
                        grid-template-columns: 219px 219px 192px;

                        .deposit-order-metric {
                            min-width: 0;

                            .deposit-order-metric-value {
                                overflow: hidden;
                                font-family: "Poppins", "Avenir Next", "Helvetica Neue", sans-serif;
                                font-size: 24px;
                                line-height: 36px;
                                text-overflow: ellipsis;
                                white-space: nowrap;

                                &.deposit-order-metric-value-today {
                                    color: #B7FF2D;
                                }
                            }

                            .deposit-order-metric-label {
                                margin-top: 9px;
                                overflow: hidden;
                                color: rgba(255, 255, 255, 0.50);
                                font-size: 20px;
                                line-height: 28px;
                                text-overflow: ellipsis;
                                white-space: nowrap;
                            }
                        }
                    }

                    .deposit-order-details {
                        display: grid;
                        gap: 12px;
                        margin: 350px 28px 0;
                        padding-bottom: 28px;
                        color: rgba(255, 255, 255, 0.50);
                        font-size: 24px;
                        line-height: 36px;

                        .deposit-order-reinvest-label {
                            color: #4C91FF;
                        }

                        .deposit-order-gift {
                            display: flex;
                            flex-wrap: wrap;
                            align-items: baseline;
                            justify-content: space-between;
                            gap: 8px 16px;

                            .deposit-order-gift-value {
                                max-width: 100%;
                                color: #4C91FF;
                                overflow-wrap: anywhere;
                            }
                        }

                        & + .deposit-order-redeem {
                            margin-top: 0;
                        }
                    }

                    .deposit-order-redeem {
                        display: grid;
                        gap: 12px;
                        margin: 362px 28px 28px;
                        padding-top: 22px;
                        border-top: 1px solid rgba(255, 255, 255, 0.10);

                        .deposit-order-redeem-status {
                            color: #B7FF2D;
                            font-size: 26px;
                            line-height: 38px;

                            &.rejected {
                                color: #FF8585;
                            }
                        }

                        .deposit-order-redeem-rejection {
                            display: flex;
                            width: 100%;
                            align-items: baseline;
                            gap: 16px;

                            .deposit-order-redeem-status {
                                flex-shrink: 0;
                            }

                            .deposit-order-redeem-reason {
                                flex: 1;
                                min-width: 0;
                                margin: 0;
                                color: #FF8585;
                                font-size: 24px;
                                line-height: 36px;
                                white-space: pre-wrap;
                                overflow-wrap: anywhere;
                            }
                        }

                        .deposit-order-reinvest-rate {
                            margin: 0;
                            color: #B7FF2D;
                            font-size: 24px;
                            line-height: 36px;
                        }

                        .deposit-order-actions {
                            display: grid;
                            grid-template-columns: repeat(2, minmax(0, 1fr));
                            gap: 16px;

                            .deposit-order-action-button {
                                min-height: 64px;
                                padding: 12px 20px;
                                border: 1px solid #B7FF2D;
                                border-radius: 999px;
                                background: #B7FF2D;
                                color: #01050C;
                                font-size: 26px;
                                line-height: 38px;
                                overflow-wrap: anywhere;

                                &.redeem {
                                    background: transparent;
                                    color: #B7FF2D;
                                }

                                &:disabled {
                                    opacity: 0.5;
                                    cursor: not-allowed;
                                }
                            }
                        }

                        .deposit-order-redeem-time {
                            color: rgba(255, 255, 255, 0.50);
                            font-size: 22px;
                            line-height: 34px;
                            overflow-wrap: anywhere;
                        }
                    }
                }
            }
        }
    }
}
</style>
