import {type PropsWithChildren} from 'react'

import {Provider as EmojiFontProvider} from '#/state/preferences/emoji-font'
import {Provider as AlsoLikedCollapseByDefaultProvider} from './also-liked-collapse-by-default'
import {Provider as AlsoLikedFeedProvider} from './also-liked-feed-enabled'
import {Provider as AltTextRequiredProvider} from './alt-text-required'
import {Provider as AtprotoExplorerProvider} from './atproto-explorer'
import {Provider as AutoCompactAccountSwitcherProvider} from './auto-compact-account-switcher'
import {Provider as AutoLikeOnRepostProvider} from './auto-like-on-repost'
import {Provider as AutoplayProvider} from './autoplay'
import {Provider as BluemojiInstanceProvider} from './bluemoji-instance'
import {Provider as BlurHiddenAttachmentsProvider} from './blur-hidden-attachments'
import {Provider as CompactAccountSwitcherProvider} from './compact-account-switcher'
import {Provider as CompactPostsProvider} from './compact-posts'
import {Provider as ConfirmFollowProvider} from './confirm-follow'
import {Provider as ConstellationProvider} from './constellation-enabled'
import {Provider as ConstellationInstanceProvider} from './constellation-instance'
import {Provider as CustomNameStylesProvider} from './custom-name-styles'
import {Provider as DeckLayoutProvider} from './deck-layout'
import {Provider as DeerVerificationProvider} from './deer-verification'
import {Provider as DirectFetchRecordsProvider} from './direct-fetch-records'
import {Provider as DisableComposerPromptProvider} from './disable-composer-prompt'
import {Provider as DisableHapticsProvider} from './disable-haptics'
import {Provider as DisableInfiniteScrollProvider} from './disable-infinite-scroll'
import {Provider as DisableTopOfFeedButtonProvider} from './disable-top-of-feed-button'
import {Provider as DisableVerifyEmailReminderProvider} from './disable-verify-email-reminder'
import {Provider as DisableViaRepostNotificationProvider} from './disable-via-repost-notification'
import {Provider as DiscoverContextEnabledProvider} from './discover-context-enabled'
import {Provider as DownloadFormatProvider} from './download-format'
import {Provider as EnableSquareAvatarsProvider} from './enable-square-avatars'
import {Provider as EnableSquareButtonsProvider} from './enable-square-buttons'
import {Provider as ExternalEmbedsProvider} from './external-embeds-prefs'
import {Provider as FaviconServiceProvider} from './favicon-service'
import {Provider as FullsizeFormatProvider} from './fullsize-format'
import {Provider as GoLinksProvider} from './go-links-enabled'
import {Provider as HiddenPostsProvider} from './hidden-posts'
import {Provider as HideBluemojiReactionsProvider} from './hide-bluemoji-reactions'
import {Provider as HideDisplayNamesProvider} from './hide-display-names'
import {Provider as HideFeedsPromoTabProvider} from './hide-feeds-promo-tab'
import {Provider as HideOwnFictionkinBadgeProvider} from './hide-own-fictionkin-badge'
import {Provider as HideQuotesOfBlockedAccountsProvider} from './hide-quotes-of-blocked-accounts'
import {Provider as HideScaryFollowButtonsProvider} from './hide-scary-follow-buttons.tsx'
import {Provider as HideSimilarAccountsRecommProvider} from './hide-similar-accounts-recommendations'
import {Provider as HideUnreplyablePostsProvider} from './hide-unreplyable-posts'
import {Provider as IgnoredAppLabelersProvider} from './ignored-app-labelers'
import {Provider as ImageCdnHostProvider} from './image-cdn-host'
import {Provider as InAppBrowserProvider} from './in-app-browser'
import {Provider as KawaiiProvider} from './kawaii'
import {Provider as LanguagesProvider} from './languages'
import {Provider as LargeAltBadgeProvider} from './large-alt-badge'
import {Provider as LoadSmallPNGsProvider} from './load-small-pngs'
import {Provider as LocalAltTextProvider} from './local-alt-text'
import {Provider as LongPressDelayProvider} from './long-press-delay'
import {Provider as MediaGridViewProvider} from './media-grid-view'
import {MetricsDisplayPreferencesProvider} from './metrics-display-preference'
import {Provider as MuffinProvider} from './muffin'
import {Provider as NameOutlinesProvider} from './name-outlines'
import {Provider as NoDiscoverProvider} from './no-discover-fallback'
import {Provider as OmitViaFieldProvider} from './omit-via-field'
import {Provider as OnekoProvider} from './oneko'
import {Provider as OpenRouterProvider} from './openrouter'
import {Provider as PasteToLinkEnabledProvider} from './paste-to-link-enabled'
import {Provider as PdsLabelProvider} from './pds-label'
import {Provider as PetCompanionProvider} from './pet-companion'
import {Provider as PlcDirectoryProvider} from './plc-directory'
import {Provider as PostNameReplacementProvider} from './post-name-replacement.tsx'
import {Provider as ProfileThemesProvider} from './profile-themes'
import {Provider as RenderBridgedHtmlProvider} from './render-bridged-html'
import {Provider as ReplyIconIndicatorsProvider} from './reply-icon-indicators'
import {Provider as RepostCarouselProvider} from './repost-carousel-enabled'
import {Provider as SeeThroughBlocksProvider} from './see-through-blocks'
import {Provider as SeenPostsProvider} from './seen-posts'
import {Provider as SettingsSyncProvider} from './settings-sync'
import {Provider as ShowAvatarFollowButtonProvider} from './show-avatar-follow-button'
import {Provider as ShowBiteButtonProvider} from './show-bite-button'
import {Provider as ShowBlockedMessagesProvider} from './show-blocked-messages'
import {Provider as ShowFollowedByOnOwnProfileProvider} from './show-followed-by-on-own-profile'
import {Provider as ShowFollowsYouBadgeProvider} from './show-follows-you-badge'
import {Provider as ShowGermDmButtonProvider} from './show-germ-dm-button'
import {Provider as ShowHiddenListsProvider} from './show-hidden-lists'
import {Provider as ShowLinkInHandleProvider} from './show-link-in-handle'
import {Provider as ShowLinkInHandleOnlyOnWorkingLinksProvider} from './show-link-in-handle-only-on-working-links'
import {Provider as ShowMdniBadgeProvider} from './show-mdni-badge'
import {Provider as ShowPostTagsProvider} from './show-post-tags'
import {Provider as ShowStandardLabelerProfileProvider} from './show-standard-labeler-profile'
import {Provider as ShowThreadPostNumbersProvider} from './show-thread-post-numbers'
import {Provider as ShowViaClientProvider} from './show-via-client'
import {Provider as SixSevenCelebrationProvider} from './six-seven-celebration'
import {Provider as SlingshotInstanceProvider} from './slingshot-instance'
import {Provider as SubtitlesProvider} from './subtitles'
import {Provider as TagSearchInstanceProvider} from './tag-search-instance'
import {Provider as TealNowPlayingProvider} from './teal-now-playing'
import {Provider as ThumbnailFormatProvider} from './thumbnail-format'
import {Provider as TidSuffixProvider} from './tid-suffix'
import {Provider as TokimekiInstanceProvider} from './tokimeki-instance'
import {Provider as TranslationServicePreferenceProvider} from './translation-service-preference'
import {Provider as TrendingSettingsProvider} from './trending'
import {Provider as UseHandleInLinksProvider} from './use-handle-in-links'
import {Provider as UsedStarterPacksProvider} from './used-starter-packs'

export {
  useAlsoLikedCollapseByDefault,
  useSetAlsoLikedCollapseByDefault,
} from './also-liked-collapse-by-default'
export {
  useAlsoLikedFeedEnabled,
  useSetAlsoLikedFeedEnabled,
} from './also-liked-feed-enabled'
export {
  useForceAltTextEnabled,
  useRequireAltTextEnabled,
  useSetForceAltTextEnabled,
  useSetRequireAltTextEnabled,
} from './alt-text-required'
export {useAutoplayDisabled, useSetAutoplayDisabled} from './autoplay'
export {useCompactPosts, useSetCompactPosts} from './compact-posts'
export {useConfirmFollow, useSetConfirmFollow} from './confirm-follow'
export {
  useDisableCustomNameStyles,
  useSetDisableCustomNameStyles,
} from './custom-name-styles'
export {useDeckLayoutEnabled, useSetDeckLayoutEnabled} from './deck-layout'
export {
  useDisableComposerPrompt,
  useSetDisableComposerPrompt,
} from './disable-composer-prompt'
export {useHapticsDisabled, useSetHapticsDisabled} from './disable-haptics'
export {
  useDisableTopOfFeedButton,
  useSetDisableTopOfFeedButton,
} from './disable-top-of-feed-button'
export {
  useDiscoverContextEnabled,
  useSetDiscoverContextEnabled,
} from './discover-context-enabled'
export {
  useExternalEmbedsPrefs,
  useSetExternalEmbedPref,
} from './external-embeds-prefs'
export {useFaviconService, useSetFaviconService} from './favicon-service'
export {useGoLinksEnabled, useSetGoLinksEnabled} from './go-links-enabled'
export {useHiddenPosts, useHiddenPostsApi} from './hidden-posts'
export {useHideDisplayNames, useSetHideDisplayNames} from './hide-display-names'
export {
  useHideFeedsPromoTab,
  useSetHideFeedsPromoTab,
} from './hide-feeds-promo-tab'
export {
  useHideScaryFollowButtons,
  useSetHideScaryFollowButtons,
} from './hide-scary-follow-buttons'
export {useImageCdnHost, useSetImageCdnHost} from './image-cdn-host'
export {useLabelDefinitions} from './label-defs'
export {useLanguagePrefs, useLanguagePrefsApi} from './languages'
export {
  useLocalAltTextEnabled,
  useSetLocalAltTextEnabled,
} from './local-alt-text'
export {useMediaGridView, useSetMediaGridView} from './media-grid-view'
export {useMuffin, useSetMuffin} from './muffin'
export {useSetShowNameOutlines, useShowNameOutlines} from './name-outlines'
export {useOmitViaField, useSetOmitViaField} from './omit-via-field'
export {useOneko, useSetOneko} from './oneko'
export {
  useOpenRouterApiKey,
  useOpenRouterConfigured,
  useOpenRouterModel,
  useSetOpenRouterApiKey,
  useSetOpenRouterModel,
} from './openrouter'
export {
  usePasteToLinkEnabled,
  useSetPasteToLinkEnabled,
} from './paste-to-link-enabled'
export {usePetCompanion, useSetPetCompanion} from './pet-companion'
export {
  readPlcDirectory,
  usePlcDirectory,
  useSetPlcDirectory,
} from './plc-directory'
export {
  useDisableProfileThemes,
  useSetDisableProfileThemes,
} from './profile-themes'
export {
  useRenderBridgedHtml,
  useSetRenderBridgedHtml,
} from './render-bridged-html'
export {
  useReplyIconIndicators,
  useSetReplyIconIndicators,
} from './reply-icon-indicators'
export {useSeeThroughBlocks, useSetSeeThroughBlocks} from './see-through-blocks'
export {
  useSetSettingsSyncEnabled,
  useSettingsSyncEnabled,
} from './settings-sync'
export {
  useSetShowAvatarFollowButton,
  useShowAvatarFollowButton,
} from './show-avatar-follow-button'
export {
  useSetShowBlockedMessages,
  useShowBlockedMessages,
} from './show-blocked-messages'
export {
  useSetShowGermDmButton,
  useShowGermDmButton,
} from './show-germ-dm-button'
export {
  useSetShowHiddenLists,
  useShowHiddenLists,
} from './show-hidden-lists'
export {useSetShowMdniBadge, useShowMdniBadge} from './show-mdni-badge'
export {useSetShowPostTags, useShowPostTags} from './show-post-tags'
export {
  useSetShowStandardLabelerProfile,
  useShowStandardLabelerProfile,
} from './show-standard-labeler-profile'
export {
  useSetShowThreadPostNumbers,
  useShowThreadPostNumbers,
} from './show-thread-post-numbers'
export {useSetSubtitlesEnabled, useSubtitlesEnabled} from './subtitles'
export {
  useSetShowTealNowPlaying,
  useShowTealNowPlaying,
} from './teal-now-playing'
export {useSetTidSuffix, useTidSuffix} from './tid-suffix'
export {
  useAutoTranslatePosts,
  useMymemoryEmail,
  useSetAutoTranslatePosts,
  useSetMymemoryEmail,
  useSetTranslationServicePreference,
  useTranslationServicePreference,
} from './translation-service-preference'

export function Provider({children}: PropsWithChildren<{}>) {
  return (
    <SettingsSyncProvider>
      <LanguagesProvider>
        <AltTextRequiredProvider>
          <AutoLikeOnRepostProvider>
            <AtprotoExplorerProvider>
              <GoLinksProvider>
                <IgnoredAppLabelersProvider>
                  <DirectFetchRecordsProvider>
                    <ShowBiteButtonProvider>
                      <RenderBridgedHtmlProvider>
                        <SeeThroughBlocksProvider>
                        <TealNowPlayingProvider>
                        <MuffinProvider>
                        <OnekoProvider>
                        <PetCompanionProvider>
                          <ConstellationProvider>
                            <ConstellationInstanceProvider>
                              <BluemojiInstanceProvider>
                                <DeerVerificationProvider>
                                  <FaviconServiceProvider>
                                    <PdsLabelProvider>
                                      <NoDiscoverProvider>
                                        <ShowLinkInHandleProvider>
                                          <ShowLinkInHandleOnlyOnWorkingLinksProvider>
                                            <UseHandleInLinksProvider>
                                              <LargeAltBadgeProvider>
                                                <ExternalEmbedsProvider>
                                                  <HiddenPostsProvider>
                                                    <FullsizeFormatProvider>
                                                      <DownloadFormatProvider>
                                                        <ImageCdnHostProvider>
                                                          <PlcDirectoryProvider>
                                                            <InAppBrowserProvider>
                                                              <DisableHapticsProvider>
                                                                <AutoplayProvider>
                                                                  <UsedStarterPacksProvider>
                                                                    <SubtitlesProvider>
                                                                      <ThumbnailFormatProvider>
                                                                        <LoadSmallPNGsProvider>
                                                                          <TrendingSettingsProvider>
                                                                            <RepostCarouselProvider>
                                                                              <AlsoLikedFeedProvider>
                                                                                <AlsoLikedCollapseByDefaultProvider>
                                                                                  <KawaiiProvider>
                                                                                    <HideFeedsPromoTabProvider>
                                                                                      <DisableViaRepostNotificationProvider>
                                                                                        <MetricsDisplayPreferencesProvider>
                                                                                          <ShowFollowsYouBadgeProvider>
                                                                                            <ShowFollowedByOnOwnProfileProvider>
                                                                                              <ShowAvatarFollowButtonProvider>
                                                                                                <ShowGermDmButtonProvider>
                                                                                                  <ShowStandardLabelerProfileProvider>
                                                                                                    <HideSimilarAccountsRecommProvider>
                                                                                                      <HideScaryFollowButtonsProvider>
                                                                                                        <ConfirmFollowProvider>
                                                                                                          <HideUnreplyablePostsProvider>
                                                                                                            <SeenPostsProvider>
                                                                                                              <CompactPostsProvider>
                                                                                                                <MediaGridViewProvider>
                                                                                                                  <EnableSquareAvatarsProvider>
                                                                                                                    <EnableSquareButtonsProvider>
                                                                                                                      <AutoCompactAccountSwitcherProvider>
                                                                                                                        <CompactAccountSwitcherProvider>
                                                                                                                          <ShowViaClientProvider>
                                                                                                                            <HideDisplayNamesProvider>
                                                                                                                              <SixSevenCelebrationProvider>
                                                                                                                                <PostNameReplacementProvider>
                                                                                                                                  <DisableVerifyEmailReminderProvider>
                                                                                                                                    <TranslationServicePreferenceProvider>
                                                                                                                                      <OpenRouterProvider>
                                                                                                                                        <DisableComposerPromptProvider>
                                                                                                                                          <DisableTopOfFeedButtonProvider>
                                                                                                                                            <DiscoverContextEnabledProvider>
                                                                                                                                              <OmitViaFieldProvider>
                                                                                                                                                <TidSuffixProvider>
                                                                                                                                                  <SlingshotInstanceProvider>
                                                                                                                                                    <TokimekiInstanceProvider>
                                                                                                                                                      <DisableInfiniteScrollProvider>
                                                                                                                                                        <HideBluemojiReactionsProvider>
                                                                                                                                                          <HideOwnFictionkinBadgeProvider>
                                                                                                                                                            <HideQuotesOfBlockedAccountsProvider>
                                                                                                                                                              <ReplyIconIndicatorsProvider>
                                                                                                                                                                <ShowPostTagsProvider>
                                                                                                                                                                  <EmojiFontProvider>
                                                                                                                                                                    <PasteToLinkEnabledProvider>
<LongPressDelayProvider>
                                                                                                                                                                      <TagSearchInstanceProvider>
                                                                                                                                                                        <DeckLayoutProvider>
                                                                                                                                                                          <ShowThreadPostNumbersProvider>
                                                                                                                                                                            <NameOutlinesProvider>
                                                                                                                                                                              <CustomNameStylesProvider>
                                                                                                                                                                                <ProfileThemesProvider>
                                                                                                                                                                                  <LocalAltTextProvider>
                                                                                                                                                                                    <BlurHiddenAttachmentsProvider>
                                                                                                                                                                                      <ShowBlockedMessagesProvider>
                                                                                                                                                                                        <ShowHiddenListsProvider>
                                                                                                                                                                                          <ShowMdniBadgeProvider>
                                                                                                                                                                                            {children}
                                                                                                                                                                                          </ShowMdniBadgeProvider>
                                                                                                                                                                                        </ShowHiddenListsProvider>
                                                                                                                                                                                      </ShowBlockedMessagesProvider>
                                                                                                                                                                                    </BlurHiddenAttachmentsProvider>
                                                                                                                                                                                  </LocalAltTextProvider>
                                                                                                                                                                                </ProfileThemesProvider>
                                                                                                                                                                              </CustomNameStylesProvider>
                                                                                                                                                                            </NameOutlinesProvider>
                                                                                                                                                                          </ShowThreadPostNumbersProvider>
                                                                                                                                                                        </DeckLayoutProvider>
                                                                                                                                                                      </TagSearchInstanceProvider>
                                                                                                                                                                    </LongPressDelayProvider>
</PasteToLinkEnabledProvider>
                                                                                                                                                                  </EmojiFontProvider>
                                                                                                                                                                </ShowPostTagsProvider>
                                                                                                                                                              </ReplyIconIndicatorsProvider>
                                                                                                                                                            </HideQuotesOfBlockedAccountsProvider>
                                                                                                                                                          </HideOwnFictionkinBadgeProvider>
                                                                                                                                                        </HideBluemojiReactionsProvider>
                                                                                                                                                      </DisableInfiniteScrollProvider>
                                                                                                                                                    </TokimekiInstanceProvider>
                                                                                                                                                  </SlingshotInstanceProvider>
                                                                                                                                                </TidSuffixProvider>
                                                                                                                                              </OmitViaFieldProvider>
                                                                                                                                            </DiscoverContextEnabledProvider>
                                                                                                                                          </DisableTopOfFeedButtonProvider>
                                                                                                                                        </DisableComposerPromptProvider>
                                                                                                                                      </OpenRouterProvider>
                                                                                                                                    </TranslationServicePreferenceProvider>
                                                                                                                                  </DisableVerifyEmailReminderProvider>
                                                                                                                                </PostNameReplacementProvider>
                                                                                                                              </SixSevenCelebrationProvider>
                                                                                                                            </HideDisplayNamesProvider>
                                                                                                                          </ShowViaClientProvider>
                                                                                                                        </CompactAccountSwitcherProvider>
                                                                                                                      </AutoCompactAccountSwitcherProvider>
                                                                                                                    </EnableSquareButtonsProvider>
                                                                                                                  </EnableSquareAvatarsProvider>
                                                                                                                </MediaGridViewProvider>
                                                                                                              </CompactPostsProvider>
                                                                                                            </SeenPostsProvider>
                                                                                                          </HideUnreplyablePostsProvider>
                                                                                                        </ConfirmFollowProvider>
                                                                                                      </HideScaryFollowButtonsProvider>
                                                                                                    </HideSimilarAccountsRecommProvider>
                                                                                                  </ShowStandardLabelerProfileProvider>
                                                                                                </ShowGermDmButtonProvider>
                                                                                              </ShowAvatarFollowButtonProvider>
                                                                                            </ShowFollowedByOnOwnProfileProvider>
                                                                                          </ShowFollowsYouBadgeProvider>
                                                                                        </MetricsDisplayPreferencesProvider>
                                                                                      </DisableViaRepostNotificationProvider>
                                                                                    </HideFeedsPromoTabProvider>
                                                                                  </KawaiiProvider>
                                                                                </AlsoLikedCollapseByDefaultProvider>
                                                                              </AlsoLikedFeedProvider>
                                                                            </RepostCarouselProvider>
                                                                          </TrendingSettingsProvider>
                                                                        </LoadSmallPNGsProvider>
                                                                      </ThumbnailFormatProvider>
                                                                    </SubtitlesProvider>
                                                                  </UsedStarterPacksProvider>
                                                                </AutoplayProvider>
                                                              </DisableHapticsProvider>
                                                            </InAppBrowserProvider>
                                                          </PlcDirectoryProvider>
                                                        </ImageCdnHostProvider>
                                                      </DownloadFormatProvider>
                                                    </FullsizeFormatProvider>
                                                  </HiddenPostsProvider>
                                                </ExternalEmbedsProvider>
                                              </LargeAltBadgeProvider>
                                            </UseHandleInLinksProvider>
                                          </ShowLinkInHandleOnlyOnWorkingLinksProvider>
                                        </ShowLinkInHandleProvider>
                                      </NoDiscoverProvider>
                                    </PdsLabelProvider>
                                  </FaviconServiceProvider>
                                </DeerVerificationProvider>
                              </BluemojiInstanceProvider>
                            </ConstellationInstanceProvider>
                          </ConstellationProvider>
                        </PetCompanionProvider>
                        </OnekoProvider>
                        </MuffinProvider>
                        </TealNowPlayingProvider>
                        </SeeThroughBlocksProvider>
                      </RenderBridgedHtmlProvider>
                    </ShowBiteButtonProvider>
                  </DirectFetchRecordsProvider>
                </IgnoredAppLabelersProvider>
              </GoLinksProvider>
            </AtprotoExplorerProvider>
          </AutoLikeOnRepostProvider>
        </AltTextRequiredProvider>
      </LanguagesProvider>
    </SettingsSyncProvider>
  )
}
