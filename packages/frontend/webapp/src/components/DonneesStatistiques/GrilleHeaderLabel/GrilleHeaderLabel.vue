<template>
    <div class="flex w-full flex-row items-center justify-center gap-2">
        <span>
            <Icon :icon="icon" class="text-xl content-center h-full" />
        </span>
        <slot />
    </div>
</template>

<script setup>
import { Icon } from "@resorptionbidonvilles/ui";

defineProps({
    icon: {
        type: String,
        required: true,
    },
});
</script>
