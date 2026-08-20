<template>
  <!-- 遮罩层 -->
  <div
    class="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
  >
    <!-- 对话框 -->
    <div
      class="bg-card border border-border rounded-lg shadow-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto"
      @click.stop
    >
      <!-- 标题栏 -->
      <div class="flex items-center justify-between p-6 border-b border-border">
        <h3 class="text-lg font-semibold text-foreground">
          {{
            isEditing
              ? $t('websiteRuleDialog.editTitle')
              : $t('websiteRuleDialog.addTitle')
          }}
        </h3>
        <button
          @click="handleCancel"
          class="text-muted-foreground hover:text-foreground transition-colors"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- 内容 -->
      <div class="p-6 space-y-6">
        <!-- 规则类型选择 -->
        <div class="space-y-2">
          <label class="text-sm font-medium text-foreground">
            {{ $te('ruleTypeSelector.title') ? $t('ruleTypeSelector.title') : '规则类型' }}
            <span class="text-destructive">*</span>
          </label>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div
              v-for="option in ruleTypeOptions"
              :key="option.value"
              @click="formData.type = option.value"
              class="relative p-3 border rounded-lg cursor-pointer transition-all hover:border-primary/50"
              :class="[
                formData.type === option.value
                  ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                  : 'border-border hover:bg-accent/50',
                option.color,
              ]"
            >
              <!-- 选中指示器 -->
              <div
                v-if="formData.type === option.value"
                class="absolute top-2 right-2 w-4 h-4 bg-primary rounded-full flex items-center justify-center"
              >
                <Check class="w-2.5 h-2.5 text-primary-foreground" />
              </div>

              <!-- 图标和标题 -->
              <div class="flex items-start space-x-3">
                <div class="flex-shrink-0 mt-0.5">
                  <component
                    :is="option.iconComponent"
                    class="w-5 h-5"
                    :class="
                      formData.type === option.value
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
            </div>
          </div>
        </div>

        <!-- 网站模式输入 -->
        <div class="space-y-2">
          <label class="text-sm font-medium text-foreground">
            {{ $t('websiteRuleDialog.pattern') }}
            <span class="text-destructive">*</span>
          </label>
          <input
            v-model="formData.pattern"
            @keyup.enter="handleSave"
            type="text"
            :placeholder="$t('websiteRuleDialog.patternPlaceholder')"
            class="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            :class="{ 'border-destructive': patternError }"
            ref="patternInput"
          />
          <div v-if="patternError" class="text-sm text-destructive">
            {{ patternError }}
          </div>
        </div>

        <!-- CSS 排除选择器输入（仅在选择"排除区域"类型时展示） -->
        <div v-if="formData.type === 'exclude-selector'" class="space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-sm font-medium text-foreground">
              CSS 排除选择器
              <span class="text-destructive">*</span>
            </label>
            <span class="text-xs text-muted-foreground">每行一个选择器</span>
          </div>
          <textarea
            v-model="excludeSelectorsText"
            rows="3"
            placeholder="每行输入一个 CSS 选择器，例如：&#10;.sidebar&#10;#comments&#10;article pre"
            class="w-full px-3 py-2 font-mono text-xs border border-input rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-y"
            :class="{ 'border-destructive': selectorError }"
          />
          <div v-if="selectorError" class="text-sm text-destructive">
            {{ selectorError }}
          </div>
          <div class="text-xs text-muted-foreground">
            匹配以上 CSS 选择器的 DOM 元素及其子元素将被完全跳过，不进行任何翻译。
          </div>
        </div>

        <!-- 描述输入 -->
        <div class="space-y-2">
          <label class="text-sm font-medium text-foreground">
            {{ $t('websiteRuleDialog.description') }}
          </label>
          <textarea
            v-model="formData.description"
            rows="2"
            :placeholder="$t('websiteRuleDialog.descriptionPlaceholder')"
            class="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
          />
        </div>

        <!-- 帮助信息 -->
        <div class="bg-muted/50 rounded-md p-4 space-y-3">
          <div class="text-sm font-medium text-foreground">
            {{ $t('websiteRuleDialog.supportedPatterns') }}
          </div>
          <div class="text-xs text-muted-foreground space-y-1">
            <div>
              <code class="px-1.5 py-0.5 rounded bg-background">
                *://example.com/*
              </code>
              - {{ $t('websiteRuleDialog.entireDomain') }}
            </div>
            <div>
              <code class="px-1.5 py-0.5 rounded bg-background">
                https://example.com/path/*
              </code>
              - {{ $t('websiteRuleDialog.specificPath') }}
            </div>
            <div>
              <code class="px-1.5 py-0.5 rounded bg-background">
                *://*.example.com/*
              </code>
              - {{ $t('websiteRuleDialog.includeSubdomain') }}
            </div>
            <div>
              <code class="px-1.5 py-0.5 rounded bg-background">file:///*</code>
              - {{ $t('websiteRuleDialog.localFile') }}
            </div>
          </div>
        </div>

        <!-- 预设模板 -->
        <div class="space-y-3">
          <label class="text-sm font-medium text-foreground">
            {{ $t('websiteRuleDialog.commonTemplates') }}
          </label>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            <button
              v-for="preset in getPresets()"
              :key="preset.name"
              @click="applyPreset(preset)"
              class="text-left p-3 border border-border rounded text-xs hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <div class="font-medium flex items-center gap-2">
                <component :is="getPresetIcon(preset.type)" class="w-3 h-3" />
                {{ preset.name }}
              </div>
              <div class="text-muted-foreground font-mono mt-1">
                {{ preset.pattern }}
              </div>
              <div
                v-if="preset.selectors"
                class="text-[11px] text-primary/80 font-mono mt-0.5"
              >
                选择器: {{ preset.selectors.join(', ') }}
              </div>
            </button>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div
        class="flex items-center justify-end gap-2 p-6 border-t border-border"
      >
        <button
          @click="handleCancel"
          class="px-4 py-2 border border-border rounded-md hover:bg-accent hover:text-accent-foreground transition-colors"
        >
          {{ $t('websiteRuleDialog.cancel') }}
        </button>
        <button
          @click="handleSave"
          :disabled="!isFormValid"
          class="px-4 py-2 rounded-md transition-colors"
          :class="[
            formData.type === 'blacklist'
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : formData.type === 'whitelist'
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white',
            !isFormValid && 'opacity-50 cursor-not-allowed',
          ]"
        >
          {{
            isEditing
              ? $t('websiteRuleDialog.update')
              : $t('websiteRuleDialog.add')
          }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { X, Shield, Heart, Code, Check } from 'lucide-vue-next';
import { WebsiteRule, WebsiteRuleType } from '@/src/modules/options/website-management/types';

const { t, te } = useI18n();

interface Props {
  rule?: WebsiteRule | null;
  isEditing: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  save: [rule: Omit<WebsiteRule, 'id' | 'createdAt'>];
  cancel: [];
}>();

const patternInput = ref<HTMLInputElement>();
const patternError = ref('');
const selectorError = ref('');
const excludeSelectorsText = ref('');

const formData = reactive({
  pattern: '',
  type: 'blacklist' as WebsiteRuleType,
  description: '',
});

const ruleTypeOptions = computed(() => [
  {
    value: 'blacklist' as WebsiteRuleType,
    label: te('ruleTypeSelector.blacklist.label')
      ? t('ruleTypeSelector.blacklist.label')
      : '黑名单',
    description: te('ruleTypeSelector.blacklist.description')
      ? t('ruleTypeSelector.blacklist.description')
      : '禁用翻译功能的网站',
    iconComponent: Shield,
    color: 'hover:border-red-200 focus:border-red-300',
  },
  {
    value: 'whitelist' as WebsiteRuleType,
    label: te('ruleTypeSelector.whitelist.label')
      ? t('ruleTypeSelector.whitelist.label')
      : '白名单',
    description: te('ruleTypeSelector.whitelist.description')
      ? t('ruleTypeSelector.whitelist.description')
      : '强制自动翻译的网站',
    iconComponent: Heart,
    color: 'hover:border-green-200 focus:border-green-300',
  },
  {
    value: 'exclude-selector' as WebsiteRuleType,
    label: te('ruleTypeSelector.excludeSelector.label')
      ? t('ruleTypeSelector.excludeSelector.label')
      : '排除区域',
    description: te('ruleTypeSelector.excludeSelector.description')
      ? t('ruleTypeSelector.excludeSelector.description')
      : '跳过指定选择器区域不翻译',
    iconComponent: Code,
    color: 'hover:border-indigo-200 focus:border-indigo-300',
  },
]);

interface PresetItem {
  name: string;
  pattern: string;
  type: WebsiteRuleType;
  selectors?: string[];
}

const presets: PresetItem[] = [
  // 黑名单预设
  { name: 'GitHub', pattern: '*://github.com/*', type: 'blacklist' },
  {
    name: 'Stack Overflow',
    pattern: '*://stackoverflow.com/*',
    type: 'blacklist',
  },
  { name: 'MDN', pattern: '*://developer.mozilla.org/*', type: 'blacklist' },
  { name: 'Google Docs', pattern: '*://docs.google.com/*', type: 'blacklist' },

  // 白名单预设
  { name: 'Wikipedia', pattern: '*://*.wikipedia.org/*', type: 'whitelist' },
  { name: 'Reddit', pattern: '*://reddit.com/*', type: 'whitelist' },
  { name: 'Medium', pattern: '*://medium.com/*', type: 'whitelist' },
  { name: 'BBC News', pattern: '*://www.bbc.com/*', type: 'whitelist' },

  // 排除区域预设
  {
    name: 'GitHub (排除代码与评论)',
    pattern: '*://github.com/*',
    type: 'exclude-selector',
    selectors: ['.blob-wrapper', '.highlight', '.timeline-comment'],
  },
  {
    name: 'Stack Overflow (排除代码块)',
    pattern: '*://stackoverflow.com/*',
    type: 'exclude-selector',
    selectors: ['pre', 'code', '.answercell pre'],
  },
];

onMounted(async () => {
  if (props.rule) {
    formData.pattern = props.rule.pattern;
    formData.type = props.rule.type;
    formData.description = props.rule.description || '';
    if (props.rule.excludeSelectors && props.rule.excludeSelectors.length > 0) {
      excludeSelectorsText.value = props.rule.excludeSelectors.join('\n');
    }
  }

  await nextTick();
  patternInput.value?.focus();
});

const isFormValid = computed(() => {
  if (!formData.pattern.trim() || patternError.value) {
    return false;
  }
  if (formData.type === 'exclude-selector') {
    const selectors = excludeSelectorsText.value
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (selectors.length === 0) {
      return false;
    }
  }
  return true;
});

const getPresets = () => {
  return presets.filter((preset) => preset.type === formData.type);
};

const getPresetIcon = (type: WebsiteRuleType) => {
  if (type === 'blacklist') return Shield;
  if (type === 'whitelist') return Heart;
  return Code;
};

const validatePattern = (pattern: string): boolean => {
  patternError.value = '';

  if (!pattern.trim()) {
    patternError.value = t('websiteRuleDialog.patternRequired');
    return false;
  }

  // 基本的URL模式验证
  const validPatterns = [
    /^\*:\/\/.*/, // *://domain
    /^https?:\/\/.*/, // http://domain or https://domain
    /^file:\/\/.*/, // file://path
  ];

  const isValid = validPatterns.some((regex) => regex.test(pattern));

  if (!isValid) {
    patternError.value = t('websiteRuleDialog.invalidPattern');
    return false;
  }

  return true;
};

const applyPreset = (preset: PresetItem) => {
  formData.pattern = preset.pattern;
  if (preset.selectors) {
    excludeSelectorsText.value = preset.selectors.join('\n');
  }
  validatePattern(preset.pattern);
};

const handleSave = () => {
  if (!validatePattern(formData.pattern)) {
    return;
  }

  let selectors: string[] | undefined = undefined;
  if (formData.type === 'exclude-selector') {
    selectorError.value = '';
    selectors = excludeSelectorsText.value
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (selectors.length === 0) {
      selectorError.value = '请至少输入一个 CSS 选择器';
      return;
    }
  }

  const ruleData: Omit<WebsiteRule, 'id' | 'createdAt'> = {
    pattern: formData.pattern.trim(),
    type: formData.type,
    description: formData.description.trim() || undefined,
    excludeSelectors: selectors,
    enabled: true,
  };

  emit('save', ruleData);
};

const handleCancel = () => {
  emit('cancel');
};
</script>
