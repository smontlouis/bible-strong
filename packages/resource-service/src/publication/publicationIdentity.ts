import {
  isBiblePublicationBundleManifest,
  isBookIntroductionsPublicationBundleManifest,
  isChapterIntroductionsPublicationBundleManifest,
  isCommentaryPublicationBundleManifest,
  isCrossReferencePublicationBundleManifest,
  isDictionaryPublicationBundleManifest,
  isDictionaryDirectoryPublicationBundleManifest,
  isInterlinearBiblePublicationBundleManifest,
  isNavePublicationBundleManifest,
  isStrongLexiconPublicationBundleManifest,
  isStudyLinksPublicationBundleManifest,
  isTimelinePublicationBundleManifest,
  type PublicationBundleManifest,
} from './publicationBundle'

export const getPublicationIdentityProjection = (
  manifest: PublicationBundleManifest
): { resourceIdentity: string; mobileCatalogId: string } =>
  isStudyLinksPublicationBundleManifest(manifest)
    ? { resourceIdentity: 'study-links', mobileCatalogId: 'study-links' }
    : isBookIntroductionsPublicationBundleManifest(manifest)
    ? { resourceIdentity: 'book-introductions', mobileCatalogId: 'book-introductions' }
    : isChapterIntroductionsPublicationBundleManifest(manifest)
    ? { resourceIdentity: 'chapter-introductions', mobileCatalogId: 'chapter-introductions' }
    : isBiblePublicationBundleManifest(manifest)
    ? {
        resourceIdentity: `bible-text:${manifest.identity.versionId}`,
        mobileCatalogId: `bible:${manifest.identity.versionId}`,
      }
    : isNavePublicationBundleManifest(manifest)
      ? {
          resourceIdentity: `nave:${manifest.identity.language}`,
          mobileCatalogId: `database:NAVE:${manifest.identity.language}`,
        }
      : isDictionaryPublicationBundleManifest(manifest)
        ? {
            resourceIdentity: `dictionary:${manifest.identity.work}:${manifest.identity.language}`,
            mobileCatalogId: `database:${manifest.identity.resourceId}:${manifest.identity.language}`,
          }
        : isDictionaryDirectoryPublicationBundleManifest(manifest)
          ? {
              resourceIdentity: 'dictionary-directory',
              mobileCatalogId: 'dictionary-directory',
            }
          : isCommentaryPublicationBundleManifest(manifest)
            ? {
                resourceIdentity: `commentary:${manifest.identity.resourceId}:${manifest.identity.language}`,
                mobileCatalogId: `database:${manifest.identity.resourceId}:${manifest.identity.language}`,
              }
            : isCrossReferencePublicationBundleManifest(manifest)
              ? {
                  resourceIdentity: `cross-references:${manifest.identity.language}`,
                  mobileCatalogId: `database:${manifest.identity.resourceId}:${manifest.identity.language}`,
                }
              : isTimelinePublicationBundleManifest(manifest)
                ? {
                    resourceIdentity: `timeline:${manifest.identity.language}`,
                    mobileCatalogId: `database:${manifest.identity.resourceId}:${manifest.identity.language}`,
                  }
                : isInterlinearBiblePublicationBundleManifest(manifest)
                  ? {
                      resourceIdentity: `interlinear-index:${manifest.identity.versionId}:${manifest.identity.language}`,
                      mobileCatalogId: `bible-interlinear:${manifest.identity.versionId}:${manifest.identity.language}`,
                    }
                  : isStrongLexiconPublicationBundleManifest(manifest)
                    ? {
                        resourceIdentity: manifest.identity.resourceId,
                        mobileCatalogId: manifest.identity.resourceId,
                      }
                    : {
                        resourceIdentity: `strong-bible-index:${manifest.identity.versionId}`,
                        mobileCatalogId: `bible-strong:${manifest.identity.versionId}`,
                      }
