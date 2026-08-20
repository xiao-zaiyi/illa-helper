<template>
  <div class="space-y-2">
    <label class="text-sm font-medium text-foreground">
      {{ $t('ruleTypeSelector.title') }}
      <span class="text-destructive">*</span>
    </label>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
      <div
        v-for="option in ruleTypeOptions"
        :key="option.value"
        @click="selectType(option.value)"
        class="relative p-3 border rounded-lg cursor-pointer transition-all hover:border-primary/50"
        :class="[
          selectedType === option.value
            ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
            : 'border-border hover:bg-accent/50',
          option.color,
        ]"
      >
        <!-- 选中指示器 -->
        <div
          v-if="selectedType === option.value"
          class="absolute top-2 right-2 w-4 h-4 bg-primary rounded-full flex items-center justify-center"
        >
          <Check class="w-2.5 h-2.5 text-primary-foreground" />
        </div>

        <!-- 图标和标题 -->
        <div class="flex items-start space-x-3">
          <div class="flex-shrink-0 mt-0.5">
            <component
              :is="getIcon(option.icon)"
              class="w-5 h-5"
              :class="
                selectedType === option.value
                  ? 'text-primary'
                  : 'text-muted-foreground'
              "
            />
          </div>
          <div class="flex-1">
            <h3 class="font-medium text-foreground">
              {{ option.label }}
            </h3>
            <p class="text-xs text-muted-foreground mt-1">
              {{ option.description }}
            </p>
          </div>
        </div>

        <!-- 单选按钮 -->
        <input
          type="radio"
          :value="option.value"
          :checked="selectedType === option.value"
          class="sr-only"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Check, Shield, Heart, Code } from 'lucide-vue-next';
import {
  RuleTypeOption,
  WebsiteRuleType,
} from '@/src/modules/options/website-management/types';

const { t, te } = useI18n();

interface Props {
  modelValue: WebsiteRuleType;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:modelValue': [value: WebsiteRuleType];
}>();

const selectedType = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
});

const ruleTypeOptions = computed<RuleTypeOption[]>(() => [
  {
    value: 'blacklist',
    label: te('ruleTypeSelector.blacklist.label')
      ? t('ruleTypeSelector.blacklist.label')
      : '黑名单',
    description: te('ruleTypeSelector.blacklist.description')
      ? t('ruleTypeSelector.blacklist.description')
      : '禁用翻译功能的网站',
    icon: 'Shield',
    color: 'hover:border-red-200 focus:border-red-300',
  },
  {
    value: 'whitelist',
    label: te('ruleTypeSelector.whitelist.label')
      ? t('ruleTypeSelector.whitelist.label')
      : '白名单',
    description: te('ruleTypeSelector.whitelist.description')
      ? t('ruleTypeSelector.whitelist.description')
      : '强制自动翻译的网站',
    icon: 'Heart',
    color: 'hover:border-green-200 focus:border-green-300',
  },
  {
    value: 'exclude-selector',
    label: te('ruleTypeSelector.excludeSelector.label')
      ? t('ruleTypeSelector.excludeSelector.label')
      : '排除区域',
    description: te('ruleTypeSelector.excludeSelector.description')
      ? t('ruleTypeSelector.excludeSelector.description')
      : '跳过指定选择器区域不翻译',
    icon: 'Code',
    color: 'hover:border-indigo-200 focus:border-indigo-300',
  },
]);

const selectType = (type: WebsiteRuleType) => {
  selectedType.value = type;
};

const getIcon = (iconName: string) => {
  const icons: Record<string, any> = {
    Shield,
    Heart,
    Code,
  };
  return icons[iconName] || Shield;
};
</script>
