<template>
    <router-view
        v-if="$route.name === recordsRoute"
        :endpoint="liveRole.endpoint"
        @back="closeRecords"
    />
    <div v-else class="community-live-page">
        <van-nav-bar
            :title="$t('申请直播')"
            :fixed="true"
            :border="false"
            z-index="99"
            @click-left="$emit('back')"
        >
            <template #left>
                <img class="live-back" src="@img/community/review-back.svg" :alt="$t('返回')" />
            </template>
            <template #right>
                <button type="button" class="live-records-entry" :disabled="!!submitRequest" @click="openRecords">
                    {{ $t('申请记录') }}
                </button>
            </template>
        </van-nav-bar>

        <main class="live-content">
            <section v-if="verificationQr" class="live-verification">
                <p>{{ $t('扫描下方二维码进行实名') }}</p>
                <div class="live-verification-frame">
                    <img :src="verificationQr" alt="" />
                </div>
            </section>

            <form class="live-form" @submit.prevent="submitApplication">
                <label class="live-field">
                    <span>{{ $t('微信ID') }}</span>
                    <span class="live-input live-text-input">
                        <input
                            v-model.trim="form.wechatId"
                            type="text"
                            maxlength="64"
                            :disabled="!!submitRequest"
                            autocomplete="off"
                            autocapitalize="off"
                            :placeholder="$t('请输入微信ID')"
                        />
                    </span>
                </label>

                <div class="live-identity df-aic-jusb">
                    <span>{{ $t('当前身份') }}</span>
                    <span class="live-identity-value">{{ $t(liveRole.label) }}</span>
                </div>

                <label class="live-field">
                    <span>{{ $t('直播会议名称') }}</span>
                    <span class="live-input live-text-input">
                        <input v-model.trim="form.meetingName" type="text" maxlength="100" :disabled="!!submitRequest" autocomplete="off" />
                    </span>
                </label>

                <div class="live-time-fields">
                    <div v-for="(field, key) in timeFields" :key="key" class="live-field">
                        <span>{{ $t(field.label) }}</span>
                        <button
                            type="button"
                            class="live-input live-time df-aic-jusb"
                            :class="{ 'has-time': form[key] }"
                            :disabled="!!submitRequest"
                            :aria-label="$t(field.placeholder)"
                            aria-haspopup="dialog"
                            @click="openTimePicker(key)"
                        >
                            <span>{{ form[key] ? formatTime(form[key]) : $t(field.placeholder) }}</span>
                            <img src="@img/community/live-time-chevron.svg" alt="" />
                        </button>
                    </div>
                </div>

                <button type="submit" class="common-btn live-submit" :disabled="!!submitRequest">
                    <van-loading v-if="submitRequest" size="16px" color="inherit">{{ $t('提交中') }}</van-loading>
                    <template v-else>{{ $t('提交申请') }}</template>
                </button>
            </form>
        </main>

        <van-popup
            v-model="showTimePicker"
            position="bottom"
            class="live-popup"
            role="dialog"
            :aria-label="$t(timeFields[activeTimeField].placeholder)"
        >
            <van-datetime-picker
                v-model="pickerDate"
                type="datetime"
                :title="$t(timeFields[activeTimeField].placeholder)"
                :confirm-button-text="$t('确认')"
                :cancel-button-text="$t('取消')"
                @confirm="chooseTime"
                @cancel="showTimePicker = false"
            />
        </van-popup>

    </div>
</template>

<script>
const timeFields = {
    startAt: { label: '开始时间', placeholder: '直播开始时间' },
    endAt: { label: '结束时间', placeholder: '直播结束时间' },
}

const communityTrainings = '/api/community/trainings'
const organizationTrainings = '/api/community/org/trainings'
const liveRoles = {
    director: { label: '董事', route: 'communityDirectorLive', endpoint: organizationTrainings },
    councilMember: { label: '理事', route: 'communityCouncilLive', endpoint: organizationTrainings },
    ceo: { label: 'CEO', route: 'communityMineLive', endpoint: communityTrainings },
    dean: { label: '院长', route: 'communityMineLive', endpoint: communityTrainings },
}

function emptyApplication() {
    return { wechatId: '', meetingName: '', startAt: null, endAt: null }
}

export default {
    name: 'CommunityLiveApplication',
    props: {
        role: {
            type: String,
            required: true,
        },
        realnameQr: {
            type: String,
            default: '',
        },
    },
    data() {
        return {
            form: emptyApplication(),
            timeFields,
            activeTimeField: 'startAt',
            pickerDate: new Date(),
            showTimePicker: false,
            openedRecordsFromApplication: false,
            submitRequest: null,
        }
    },
    computed: {
        liveRole() {
            return liveRoles[this.role]
        },
        recordsRoute() {
            return `${this.liveRole.route}Records`
        },
        verificationQr() {
            return this.liveRole.endpoint === communityTrainings ? this.realnameQr : ''
        },
    },
    beforeDestroy() {
        this.submitRequest?.abort()
    },
    methods: {
        openRecords() {
            this.openedRecordsFromApplication = true
            this.$router.push({ name: this.recordsRoute, params: this.$route.params })
        },
        closeRecords() {
            if (this.openedRecordsFromApplication) {
                this.$router.back()
                return
            }
            this.$router.replace({ name: this.liveRole.route, params: this.$route.params })
        },
        formatTime(date, forRequest = false) {
            const pad = value => String(value).padStart(2, '0')
            const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(pad).join(forRequest ? '-' : '.')
            const time = [date.getHours(), date.getMinutes()].map(pad).join(':')
            return `${day} ${time}${forRequest ? ':00' : ''}`
        },
        openTimePicker(key) {
            this.activeTimeField = key
            this.pickerDate = new Date(this.form[key] || this.form.startAt || Date.now())
            this.showTimePicker = true
        },
        chooseTime(value) {
            const date = new Date(value)
            date.setSeconds(0, 0)
            this.form[this.activeTimeField] = date
            this.showTimePicker = false
        },
        async submitApplication() {
            if (this.submitRequest) return
            const { wechatId, meetingName, startAt, endAt } = this.form
            if (!wechatId) return this.$toast(this.$t('请输入微信ID'))
            if (!meetingName) return this.$toast(this.$t('请输入直播会议名称'))
            if (!startAt || !endAt) return this.$toast(this.$t('请选择直播起止时间'))
            if (endAt <= startAt) return this.$toast(this.$t('结束时间须晚于开始时间'))

            const request = new AbortController()
            this.submitRequest = request
            try {
                const res = await this.$http.post(this.liveRole.endpoint, {
                    wechat: wechatId,
                    title: meetingName,
                    start_at: this.formatTime(startAt, true),
                    end_at: this.formatTime(endAt, true),
                }, { signal: request.signal })
                if (request.signal.aborted || res.code !== 200) return
                if (!Array.isArray(res.data) || res.data.length) throw new Error('直播申请响应格式不匹配')

                this.form = emptyApplication()
                this.$messageTip.success(this.$t('直播申请已提交'))
            } catch (error) {
                if (request.signal.aborted) return
                console.log('直播申请失败', error?.status || error?.message)
                if (!error?.status) this.$toast(this.$t('提交结果未确认，请查看申请记录'))
            } finally {
                if (this.submitRequest === request) this.submitRequest = null
            }
        },
    },
}
</script>

<style scoped lang="less">
.community-live-page {
    width: 750px;
    max-width: 100%;
    margin: 0 auto;
    background: #01050C;
    color: var(--app-text);

    /deep/ .van-nav-bar {
        left: 50%;
        width: 750px;
        max-width: 100%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.6) !important;
        backdrop-filter: none !important;

        .van-nav-bar__content {
            height: 108px;
        }

        .van-nav-bar__title {
            max-width: 52%;
            font-size: 32px;
            font-weight: 600;
            line-height: 45px;
        }

        .van-nav-bar__left,
        .van-nav-bar__right {
            padding: 0;
        }

        .van-nav-bar__left {
            left: 30px;
        }

        .van-nav-bar__right {
            right: 30px;
        }
    }

    .live-back {
        display: block;
        width: 52px;
        height: 52px;
    }

    .live-records-entry {
        max-width: 175px;
        padding: 4px 0;
        border: 0;
        background: transparent;
        color: var(--app-text);
        font: inherit;
        font-size: 28px;
        line-height: 39px;
        text-align: right;
    }

    .live-content {
        padding: 108px 30px calc(64px + env(safe-area-inset-bottom, 0px));

        .live-verification {
            padding-top: 30px;
            text-align: center;

            p {
                margin: 0 0 60px;
                font-size: 24px;
                line-height: 34px;
            }

            .live-verification-frame {
                display: grid;
                width: 400px;
                height: 400px;
                margin: 0 auto;
                place-items: center;
                background:
                    url('~@img/community/my-community/live-join/qr-panel.svg') center / 320px 320px no-repeat,
                    url('~@img/community/my-community/live-join/qr-frame.svg') center / contain no-repeat;

                img {
                    width: 266px;
                    height: 266px;
                    object-fit: contain;
                }
            }
        }

        .live-form {
            display: grid;
            gap: 30px;
            margin-top: 60px;
            font-size: 28px;
            line-height: 39px;

            .live-field {
                display: grid;
                min-width: 0;
                gap: 20px;
            }

            .live-input,
            .live-identity {
                width: 100%;
                min-width: 0;
                height: 103px;
                padding: 0 30px;
                border: 0;
                border-radius: 20px;
                background: var(--app-surface);
                color: var(--app-text);
                font: inherit;
            }

            .live-text-input {
                display: flex;

                &:focus-within {
                    box-shadow: inset 0 0 0 1px var(--app-primary), 0 4px 20px var(--app-primary);
                }

                input {
                    min-width: 0;
                    width: 100%;
                    height: 100%;
                    padding: 0;
                    font-family: inherit;
                    line-height: inherit;
                }
            }

            .live-identity-value {
                color: var(--app-text-secondary);
            }

            .live-time-fields {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 10px;

                .live-time {
                    gap: 12px;
                    color: rgba(184, 195, 212, 0.5);
                    text-align: left;

                    &.has-time {
                        color: var(--app-text);
                    }

                    img {
                        flex: 0 0 auto;
                        width: 16px;
                        height: 16px;
                    }
                }
            }

            .live-submit {
                min-height: 88px;
                margin-top: 40px;
                border: 0;
                box-shadow: none;
                font: inherit;
                font-weight: 600;
            }
        }
    }

    .live-popup {
        right: 0;
        max-width: 750px;
        max-height: 85vh;
        margin: 0 auto;
        padding-bottom: env(safe-area-inset-bottom, 0px);
        border-radius: 32px 32px 0 0;
        background: var(--app-bg-elevated) !important;

        /deep/ .van-picker {
            background: var(--app-bg-elevated);

            .van-picker__title,
            .van-picker-column__item--selected {
                color: var(--app-text);
            }

            .van-picker__confirm {
                color: var(--app-primary-light);
            }

            .van-picker__cancel,
            .van-picker-column__item:not(.van-picker-column__item--selected) {
                color: var(--app-text-secondary);
            }

            .van-picker__mask {
                background-image: linear-gradient(180deg, rgba(10, 18, 36, 0.85), rgba(10, 18, 36, 0.3)),
                    linear-gradient(0deg, rgba(10, 18, 36, 0.85), rgba(10, 18, 36, 0.3));
            }

            .van-picker__frame::after {
                border-color: var(--app-border);
            }
        }

    }
}
</style>
