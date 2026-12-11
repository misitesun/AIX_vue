<template>
    <nav class="home-tab-bar" :aria-label="$t('主导航')">
        <router-link
            v-for="tab in tabs"
            :key="tab.name"
            :to="tab.name === 'community' && active === 'community' ? $route.fullPath : { name: tab.name }"
            class="home-tab-bar-item df-aic-jucen"
            :class="{ active: active === tab.name, 'community-tab': tab.name === 'community' }"
            :aria-current="active === tab.name ? 'page' : null"
        >
            <img v-if="active === tab.name" :src="tab.icon" alt="" />
            <span>{{ $t(tab.label) }}</span>
        </router-link>
    </nav>
</template>

<script>
import homeIcon from '@img/home-nav-home.png'
import nodeIcon from '@img/node-tab-active.svg'
import communityIcon from '@img/community/tab-active.svg'
import assetsIcon from '@img/asset-nav-active.svg'
import mineIcon from '@img/mine-tab-active.svg'

const tabs = [
    { name: 'index', label: '首页', icon: homeIcon },
    { name: 'node', label: '节点', icon: nodeIcon },
    { name: 'community', label: '社区', icon: communityIcon },
    { name: 'assets', label: '资产', icon: assetsIcon },
    { name: 'mine', label: '我的', icon: mineIcon },
]

export default {
    name: 'HomeTabBar',
    props: {
        active: {
            type: String,
            default: 'index',
            validator(value) {
                return tabs.some(tab => tab.name === value)
            },
        },
    },
    data() {
        return { tabs }
    },
}
</script>

<style scoped lang="less">
// 首页底部 TabBar：固定悬浮在视口底部，组件统一处理位置、视觉与选中态。
.home-tab-bar {
    position: fixed;
    left: 50%;
    // 兼容 iPhone 底部安全区；Safari 地址栏变化由应用层动态视口高度处理。
    bottom: calc(30px + env(safe-area-inset-bottom, 0px));
    z-index: 99;
    width: 690px;
    height: 98px;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    align-items: center;
    padding: 0 10px;
    transform: translateX(-50%);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.10);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);

    .home-tab-bar-item {
        min-width: 0;
        height: 78px;
        padding: 0 6px;
        border-radius: 999px;
        color: rgba(255, 255, 255, 0.80);
        font-size: 28px;
        font-weight: 500;
        line-height: 39px;
        text-decoration: none;

        span {
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        &.active {
            gap: 4px;
            background: #1261F3;
            color: #FFFFFF;
            font-size: 24px;
            line-height: 34px;

            img {
                flex: 0 0 auto;
                width: 52px;
                height: 52px;
            }
        }

        &.community-tab img {
            width: 46px;
            height: 46px;
        }
    }
}
</style>
