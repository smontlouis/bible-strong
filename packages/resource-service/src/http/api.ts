import {
  CommentaryReadingIndexRequest,
  CommentaryReadingIndexResponse,
  CommentaryReadingSectionRequest,
  CommentaryReadingSectionResponse,
} from '@bible-strong/resource-domain/contracts/commentaryReadingContract'
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from '@effect/platform'
import { Schema } from 'effect'

import {
  SearchAnalyticsAcceptedDto,
  SearchAnalyticsEventDto,
} from '@bible-strong/resource-domain/contracts/searchAnalyticsContract'
import {
  BibleChapterDto,
  BibleChaptersDto,
  BibleChaptersQuery,
  BiblePericopeIndexDto,
  BibleChapterRequest,
  BibleMultiSearchQuery,
  BibleMultiSearchResponseDto,
  BibleVersionCoverageDto,
  BibleVersionPath,
  BibleSearchQuery,
  BibleSearchResponseDto,
  BibleVerseTextsDto,
  BibleVerseTextsQuery,
} from '@bible-strong/resource-domain/contracts/bibleChapterContract'
import {
  BiblePassageDto,
  BiblePassageQuery,
} from '@bible-strong/resource-domain/contracts/biblePassageContract'
import {
  NaveLanguagePath,
  NaveTopicListResponseDto,
  NaveTopicPath,
  NaveTopicResponseDto,
  NaveTopicsQuery,
  NaveVersePath,
  NaveVerseTopicsResponseDto,
} from '@bible-strong/resource-domain/contracts/naveContract'
import {
  StudyLinkKind,
  StudyLinksQuery,
  StudyLinksResponseDto,
} from '@bible-strong/resource-domain/contracts/studyLinksContract'
import {
  BookIntroductionPath,
  BookIntroductionResponseDto,
} from '@bible-strong/resource-domain/contracts/bookIntroductionContract'
import {
  DictionaryCatalogQuery,
  DictionaryCatalogResponseDto,
  DictionaryDirectoryQuery,
  DictionaryDirectoryResponseDto,
  DictionaryEntriesBatchQuery,
  DictionaryEntriesBatchResponseDto,
  DictionaryEntriesQuery,
  DictionaryEntriesResponseDto,
  DictionaryEntryIdPath,
  DictionaryEntryPath,
  DictionaryEntryResponseDto,
  DictionaryPassageAnchorsResponseDto,
  DictionaryPassageDiscoveryResponseDto,
  DictionaryPassagePath,
  DictionaryPassageQuery,
  DictionaryResourcePath,
  DictionaryTermPath,
  DictionaryTermQuery,
  DictionaryTermResponseDto,
  DictionaryVersePath,
  DictionaryVerseWordsResponseDto,
} from '@bible-strong/resource-domain/contracts/dictionaryContract'
import {
  StrongBibleBookPath,
  StrongBibleChapterDto,
  StrongBibleChapterPath,
  StrongBibleCountsBatchDto,
  StrongBibleCountsDto,
  StrongBibleCoverageDto,
  StrongBibleIdentityPath,
  StrongBibleLemmaStatsDto,
  StrongBibleOccurrencesDto,
  StrongBibleOccurrencesQuery,
  StrongBibleReferencesQuery,
  StrongBibleVersionPath,
} from '@bible-strong/resource-domain/contracts/strongBibleContract'
import {
  InterlinearBibleChapterDto,
  InterlinearBibleChapterPath,
  InterlinearBibleCountsDto,
  InterlinearBibleCoverageDto,
  InterlinearBibleCoveragePath,
  InterlinearBibleIdentityPath,
  InterlinearBibleOccurrencesDto,
  InterlinearBibleOccurrencesQuery,
} from '@bible-strong/resource-domain/contracts/interlinearBibleContract'
import {
  StrongLexiconBrowseQuery,
  StrongLexiconChapterEntitiesPath,
  StrongLexiconChapterEntitiesQuery,
  StrongLexiconChapterEntitiesResponseDto,
  StrongLexiconEntitiesResponseDto,
  StrongLexiconPlacesResponseDto,
  StrongLexiconEntityPassagesResponseDto,
  StrongLexiconEntryQuery,
  StrongLexiconEntryDto,
  StrongLexiconEntryCardsDto,
  StrongLexiconEntriesQuery,
  StrongLexiconEntryPath,
  StrongLexiconEntityPath,
  StrongLexiconEntityResponseDto,
  StrongLexiconLanguageQuery,
  StrongLexiconModulePath,
  StrongLexiconModuleStateDto,
  StrongLexiconMorphologyQuery,
  StrongLexiconMorphologyResponseDto,
  StrongLexiconNumberPath,
  StrongLexiconNumberSensesDto,
  StrongLexiconRandomQuery,
  StrongLexiconSearchResponseDto,
} from '@bible-strong/resource-domain/contracts/strongLexiconContract'
import {
  CommentaryChapterPath,
  CommentaryChapterResponseDto,
  CommentaryCoveragePath,
  CommentaryCoverageResponseDto,
  CommentaryPath,
  CommentaryVerseResponseDto,
  CommentaryVerseSectionsPath,
  CommentaryVerseSectionsQuery,
  CommentaryVerseSectionsResponseDto,
  CrossReferencePath,
  CrossReferenceResponseDto,
} from '@bible-strong/resource-domain/contracts/supplementaryContract'
import {
  TimelineEventPath,
  TimelineEventResponseDto,
  TimelineEventsQuery,
  TimelineEventsResponseDto,
  TimelineLanguagePath,
} from '@bible-strong/resource-domain/contracts/timelineContract'
import {
  VerseStudyPath,
  VerseStudyQuery,
  VerseStudyResponseDto,
} from '@bible-strong/resource-domain/contracts/verseStudyContract'
import {
  InvalidResourceRequestProblem,
  ResourceInternalProblem,
  ResourceNotFoundProblem,
  ResourceRateLimitedProblem,
  ResourceUnavailableProblem,
} from './problems'

export class HealthResponse extends Schema.Class<HealthResponse>('HealthResponse')({
  status: Schema.Literal('ok'),
}) {}

const SystemApi = HttpApiGroup.make('system').add(
  HttpApiEndpoint.get('health', '/health').addSuccess(HealthResponse)
)

const SearchAnalyticsApi = HttpApiGroup.make('searchAnalytics').add(
  HttpApiEndpoint.post('recordSearchEvent', '/v1/search-events')
    .setPayload(SearchAnalyticsEventDto)
    .addSuccess(SearchAnalyticsAcceptedDto, { status: 202 })
    .addError(InvalidResourceRequestProblem, { status: 400 })
    .addError(ResourceRateLimitedProblem, { status: 429 })
)

const BibleApi = HttpApiGroup.make('bibles')
  .add(
    HttpApiEndpoint.get('getBibleChapters', '/v1/bibles/chapters')
      .setUrlParams(BibleChaptersQuery)
      .addSuccess(BibleChaptersDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('searchBibles', '/v1/bibles/search')
      .setUrlParams(BibleMultiSearchQuery)
      .addSuccess(BibleMultiSearchResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('searchBiblesSemantic', '/v1/bibles/semantic-search')
      .setUrlParams(BibleMultiSearchQuery)
      .addSuccess(BibleMultiSearchResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('searchBible', '/v1/bibles/:version/search')
      .setPath(BibleVersionPath)
      .setUrlParams(BibleSearchQuery)
      .addSuccess(BibleSearchResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('searchBibleSemantic', '/v1/bibles/:version/semantic-search')
      .setPath(BibleVersionPath)
      .setUrlParams(BibleSearchQuery)
      .addSuccess(BibleSearchResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getBibleChapter', '/v1/bibles/:version/books/:book/chapters/:chapter')
      .setPath(BibleChapterRequest)
      .addSuccess(BibleChapterDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getBibleVerseTexts', '/v1/bibles/:version/verses')
      .setPath(BibleVersionPath)
      .setUrlParams(BibleVerseTextsQuery)
      .addSuccess(BibleVerseTextsDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getBiblePericopes', '/v1/bibles/:version/pericopes')
      .setPath(BibleVersionPath)
      .addSuccess(BiblePericopeIndexDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getBibleCoverage', '/v1/bibles/:version/coverage')
      .setPath(BibleVersionPath)
      .addSuccess(BibleVersionCoverageDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const NaveApi = HttpApiGroup.make('naves')
  .add(
    HttpApiEndpoint.get('getNaveTopic', '/v1/naves/:language/topics/:normalizedName')
      .setPath(NaveTopicPath)
      .addSuccess(NaveTopicResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('listNaveTopics', '/v1/naves/:language/topics')
      .setPath(NaveLanguagePath)
      .setUrlParams(NaveTopicsQuery)
      .addSuccess(NaveTopicListResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getNaveVerseTopics', '/v1/naves/:language/verses/:verseKey/topics')
      .setPath(NaveVersePath)
      .addSuccess(NaveVerseTopicsResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getRandomNaveTopic', '/v1/naves/:language/random')
      .setPath(NaveLanguagePath)
      .addSuccess(NaveTopicResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const DictionaryApi = HttpApiGroup.make('dictionaries')
  .add(
    HttpApiEndpoint.get('listDictionaries', '/v1/dictionaries')
      .setUrlParams(DictionaryCatalogQuery)
      .addSuccess(DictionaryCatalogResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('browseDictionaryDirectory', '/v1/dictionaries/directory')
      .setUrlParams(DictionaryDirectoryQuery)
      .addSuccess(DictionaryDirectoryResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    // A term page names its notion by a slug; the notion is found by it (ADR-0115).
    HttpApiEndpoint.get('readDictionaryTerm', '/v1/dictionaries/terms/:slug')
      .setPath(DictionaryTermPath)
      .setUrlParams(DictionaryTermQuery)
      .addSuccess(DictionaryTermResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      // Declared for the problems the lookup shares with the other routes; an unknown slug is
      // answered without a notion, never 404.
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'discoverDictionaryPassageEntries',
      '/v1/dictionaries/verses/:verseKey/entries'
    )
      .setPath(DictionaryPassagePath)
      .setUrlParams(DictionaryPassageQuery)
      .addSuccess(DictionaryPassageDiscoveryResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('listDictionaryEntries', '/v1/dictionaries/:work/:language/entries')
      .setPath(DictionaryResourcePath)
      .setUrlParams(DictionaryEntriesQuery)
      .addSuccess(DictionaryEntriesResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getDictionaryEntriesBatch',
      '/v1/dictionaries/:work/:language/entries/batch'
    )
      .setPath(DictionaryResourcePath)
      .setUrlParams(DictionaryEntriesBatchQuery)
      .addSuccess(DictionaryEntriesBatchResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getDictionaryEntry', '/v1/dictionaries/:work/:language/entries/:word')
      .setPath(DictionaryEntryPath)
      .addSuccess(DictionaryEntryResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getDictionaryEntryById',
      '/v1/dictionaries/:work/:language/entries/by-id/:id'
    )
      .setPath(DictionaryEntryIdPath)
      .addSuccess(DictionaryEntryResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getDictionaryVerseWords',
      '/v1/dictionaries/:work/:language/verses/:verseKey/words'
    )
      .setPath(DictionaryVersePath)
      .addSuccess(DictionaryVerseWordsResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getDictionaryPassageAnchors',
      '/v1/dictionaries/:work/:language/verses/:verseKey/entries'
    )
      .setPath(DictionaryVersePath)
      .addSuccess(DictionaryPassageAnchorsResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const StrongBibleApi = HttpApiGroup.make('strongBibles')
  .add(
    HttpApiEndpoint.get('getStrongBibleCoverage', '/v1/strong-bibles/:version/coverage')
      .setPath(StrongBibleVersionPath)
      .addSuccess(StrongBibleCoverageDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getStrongBibleChapter',
      '/v1/strong-bibles/:version/books/:book/chapters/:chapter'
    )
      .setPath(StrongBibleChapterPath)
      .addSuccess(StrongBibleChapterDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    // Declared before the counts of one reference, whose path would read `batch` as one.
    HttpApiEndpoint.get(
      'getStrongBibleCountsBatch',
      '/v1/strong-bibles/:version/books/:book/identities/batch/counts'
    )
      .setPath(StrongBibleBookPath)
      .setUrlParams(StrongBibleReferencesQuery)
      .addSuccess(StrongBibleCountsBatchDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getStrongBibleCounts',
      '/v1/strong-bibles/:version/books/:book/identities/:reference/counts'
    )
      .setPath(StrongBibleIdentityPath)
      .addSuccess(StrongBibleCountsDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getStrongBibleOccurrences',
      '/v1/strong-bibles/:version/books/:book/identities/:reference/occurrences'
    )
      .setPath(StrongBibleIdentityPath)
      .setUrlParams(StrongBibleOccurrencesQuery)
      .addSuccess(StrongBibleOccurrencesDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getStrongBibleLemmaStats',
      '/v1/strong-bibles/:version/books/:book/identities/:reference/lemmas'
    )
      .setPath(StrongBibleIdentityPath)
      .addSuccess(StrongBibleLemmaStatsDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const InterlinearBibleApi = HttpApiGroup.make('interlinearBibles')
  .add(
    HttpApiEndpoint.get(
      'getInterlinearBibleCoverage',
      '/v1/interlinear-bibles/:version/languages/:language/coverage'
    )
      .setPath(InterlinearBibleCoveragePath)
      .addSuccess(InterlinearBibleCoverageDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getInterlinearBibleChapter',
      '/v1/interlinear-bibles/:version/languages/:language/books/:book/chapters/:chapter'
    )
      .setPath(InterlinearBibleChapterPath)
      .addSuccess(InterlinearBibleChapterDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getInterlinearBibleCounts',
      '/v1/interlinear-bibles/:version/languages/:language/identities/:reference/counts'
    )
      .setPath(InterlinearBibleIdentityPath)
      .addSuccess(InterlinearBibleCountsDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getInterlinearBibleOccurrences',
      '/v1/interlinear-bibles/:version/languages/:language/identities/:reference/occurrences'
    )
      .setPath(InterlinearBibleIdentityPath)
      .setUrlParams(InterlinearBibleOccurrencesQuery)
      .addSuccess(InterlinearBibleOccurrencesDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const StrongLexiconApi = HttpApiGroup.make('strongLexicon')
  .add(
    HttpApiEndpoint.get('getStrongLexiconModule', '/v1/strong-lexicon/modules/:moduleId')
      .setPath(StrongLexiconModulePath)
      .addSuccess(StrongLexiconModuleStateDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getStrongLexiconEntries', '/v1/strong-lexicon/entries/batch')
      .setUrlParams(StrongLexiconEntriesQuery)
      .addSuccess(StrongLexiconEntryCardsDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getStrongLexiconEntry', '/v1/strong-lexicon/entries/:reference')
      .setPath(StrongLexiconEntryPath)
      .setUrlParams(StrongLexiconEntryQuery)
      .addSuccess(StrongLexiconEntryDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getStrongLexiconNumberSenses', '/v1/strong-lexicon/numbers/:number/senses')
      .setPath(StrongLexiconNumberPath)
      .setUrlParams(StrongLexiconLanguageQuery)
      .addSuccess(StrongLexiconNumberSensesDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('browseStrongLexicon', '/v1/strong-lexicon/entries')
      .setUrlParams(StrongLexiconBrowseQuery)
      .addSuccess(StrongLexiconSearchResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getRandomStrongLexiconEntry', '/v1/strong-lexicon/random')
      .setUrlParams(StrongLexiconRandomQuery)
      .addSuccess(StrongLexiconSearchResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getStrongLexiconMorphologies', '/v1/strong-lexicon/morphologies')
      .setUrlParams(StrongLexiconMorphologyQuery)
      .addSuccess(StrongLexiconMorphologyResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('listStrongLexiconEntities', '/v1/strong-lexicon/entities')
      .setUrlParams(StrongLexiconLanguageQuery)
      .addSuccess(StrongLexiconEntitiesResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('listStrongLexiconPlaces', '/v1/strong-lexicon/places')
      .setUrlParams(StrongLexiconLanguageQuery)
      .addSuccess(StrongLexiconPlacesResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getStrongLexiconEntityPassages',
      '/v1/strong-lexicon/entities/:uniqueName/passages'
    )
      .setPath(StrongLexiconEntityPath)
      .addSuccess(StrongLexiconEntityPassagesResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getStrongLexiconEntity', '/v1/strong-lexicon/entities/:uniqueName')
      .setPath(StrongLexiconEntityPath)
      .setUrlParams(StrongLexiconLanguageQuery)
      .addSuccess(StrongLexiconEntityResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getStrongLexiconChapterEntities',
      '/v1/strong-lexicon/entities/chapters/:bookCode/:chapter'
    )
      .setPath(StrongLexiconChapterEntitiesPath)
      .setUrlParams(StrongLexiconChapterEntitiesQuery)
      .addSuccess(StrongLexiconChapterEntitiesResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const SupplementaryApi = HttpApiGroup.make('supplementary')
  .add(
    HttpApiEndpoint.post('getCommentaryReadingIndex', '/v1/commentaries/reading-index')
      .setPayload(CommentaryReadingIndexRequest)
      .addSuccess(CommentaryReadingIndexResponse)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.post('getCommentaryReadingSection', '/v1/commentaries/reading-section')
      .setPayload(CommentaryReadingSectionRequest)
      .addSuccess(CommentaryReadingSectionResponse)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getCommentaryVerseSections', '/v1/commentaries/verses/:verseKey/sections')
      .setPath(CommentaryVerseSectionsPath)
      .setUrlParams(CommentaryVerseSectionsQuery)
      .addSuccess(CommentaryVerseSectionsResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getCommentaryCoverage', '/v1/commentaries/:collection/:language/coverage')
      .setPath(CommentaryCoveragePath)
      .addSuccess(CommentaryCoverageResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getCommentaryVerse',
      '/v1/commentaries/:collection/:language/verses/:verseKey'
    )
      .setPath(CommentaryPath)
      .addSuccess(CommentaryVerseResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get(
      'getCommentaryChapter',
      '/v1/commentaries/:collection/:language/chapters/:book/:chapter'
    )
      .setPath(CommentaryChapterPath)
      .addSuccess(CommentaryChapterResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .add(
    HttpApiEndpoint.get('getCrossReferences', '/v1/cross-references/:language/verses/:verseKey')
      .setPath(CrossReferencePath)
      .addSuccess(CrossReferenceResponseDto)
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const TimelineApi = HttpApiGroup.make('timelines')
  .add(
    HttpApiEndpoint.get('listTimelineEvents', '/v1/timelines/:language/events')
      .setPath(TimelineLanguagePath)
      .setUrlParams(TimelineEventsQuery)
      .addSuccess(TimelineEventsResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })
  .add(
    HttpApiEndpoint.get('getTimelineEvent', '/v1/timelines/:language/events/:slug')
      .setPath(TimelineEventPath)
      .addSuccess(TimelineEventResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )

// What a verse page gathers around a verse that is the same in every Bible of a language
// (ADR-0115). A verse with nothing to gather is answered with empty parts, never as absent.
const VerseStudyApi = HttpApiGroup.make('verseStudies')
  .add(
    HttpApiEndpoint.get('readVerseStudy', '/v1/verse-studies/:language/:verseKey')
      .setPath(VerseStudyPath)
      .setUrlParams(VerseStudyQuery)
      .addSuccess(VerseStudyResponseDto)
      .addError(InvalidResourceRequestProblem, { status: 400 })
      // Declared for the problems the parts share with their own routes; what a part has
      // nothing for is left empty, and the study is never answered 404.
      .addError(ResourceNotFoundProblem, { status: 404 })
      .addError(ResourceUnavailableProblem, { status: 503 })
      .addError(ResourceInternalProblem, { status: 500 })
  )
  .addError(ResourceRateLimitedProblem, { status: 429 })

const StudyLinksPath = Schema.Struct({
  kind: StudyLinkKind,
  key: Schema.NonEmptyString,
})

const StudyLinksApi = HttpApiGroup.make('studyLinks').add(
  HttpApiEndpoint.get('readStudyLinks', '/v1/study-links/:kind/:key')
    .setPath(StudyLinksPath)
    .setUrlParams(StudyLinksQuery)
    .addSuccess(StudyLinksResponseDto)
    .addError(InvalidResourceRequestProblem, { status: 400 })
    .addError(ResourceNotFoundProblem, { status: 404 })
    .addError(ResourceUnavailableProblem, { status: 503 })
    .addError(ResourceInternalProblem, { status: 500 })
)

const BookIntroductionsApi = HttpApiGroup.make('bookIntroductions').add(
  HttpApiEndpoint.get('readBookIntroduction', '/v1/book-introductions/:language/:book')
    .setPath(BookIntroductionPath)
    .addSuccess(BookIntroductionResponseDto)
    .addError(InvalidResourceRequestProblem, { status: 400 })
    .addError(ResourceNotFoundProblem, { status: 404 })
    .addError(ResourceUnavailableProblem, { status: 503 })
    .addError(ResourceInternalProblem, { status: 500 })
)

// A passage for an outside site: the Worker asks for its API key first (ADR-0130).
const EmbedApi = HttpApiGroup.make('embed').add(
  HttpApiEndpoint.get('readBiblePassage', '/v1/embed/passage')
    .setUrlParams(BiblePassageQuery)
    .addSuccess(BiblePassageDto)
    .addError(InvalidResourceRequestProblem, { status: 400 })
    .addError(ResourceNotFoundProblem, { status: 404 })
    .addError(ResourceUnavailableProblem, { status: 503 })
    .addError(ResourceInternalProblem, { status: 500 })
)

export class ResourceApi extends HttpApi.make('resource-api')
  .add(SystemApi)
  .add(SearchAnalyticsApi)
  .add(BibleApi)
  .add(NaveApi)
  .add(DictionaryApi)
  .add(StrongBibleApi)
  .add(InterlinearBibleApi)
  .add(StrongLexiconApi)
  .add(SupplementaryApi)
  .add(TimelineApi)
  .add(StudyLinksApi)
  .add(BookIntroductionsApi)
  .add(VerseStudyApi)
  .add(EmbedApi) {}
