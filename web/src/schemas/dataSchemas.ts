import { z } from 'zod';

const SafeUrlSchema = z
  .string()
  .refine((v) => v === '' || /^https?:\/\//i.test(v), { message: 'Invalid URL' });

const ImageObjSchema = z
  .object({
    url: SafeUrlSchema,
    fallback_url: SafeUrlSchema.optional().default(''),
    alt: z.string().optional().default(''),
    source: z.string().optional().default(''),
  })
  .nullable()
  .optional();

const MetadataSchema = z.object({
  schema_version: z.literal('1.0'),
  section: z.string(),
  generated_at: z.string().min(1),
  status: z.literal('valid'),
  validation: z.object({
    passed: z.literal(true),
    validated_at: z.string().min(1),
    validator_version: z.string(),
    errors: z.array(z.string()).optional().default([]),
  }),
  source: z.object({
    provider: z.string().min(1),
    status: z.string().min(1),
  }),
  fallback_used: z.boolean().optional().default(false),
});

function makeEnvelope<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    metadata: MetadataSchema,
    data: dataSchema,
  });
}

export const ManifestSchema = z.object({
  schema_version: z.literal('1.0'),
  generated_at: z.string().min(1),
  local_stamp: z.string().optional().default(''),
  timezone: z.string().optional().default('Asia/Tehran'),
  status: z.literal('valid'),
  build_id: z.string().min(1),
  bot_promo: z
    .object({
      bot_name: z.string().default('Morning Bot'),
      channel_handle: z.string().default('@sentencedIntoMusic'),
      channel_url: SafeUrlSchema.default(''),
      bot_url: SafeUrlSchema.default(''),
    })
    .optional(),
  sections: z.record(
    z.object({
      file: z.string(),
      status: z.enum(['valid', 'unavailable']),
      generated_at: z.string().nullable(),
      fallback_used: z.boolean().default(false),
      hash: z.string().default(''),
    }),
  ),
});

export const WeatherEnvelopeSchema = makeEnvelope(
  z.object({
    city: z.string().min(1),
    timezone: z.string().optional().default('Asia/Tehran'),
    source: z.string().optional().default('OpenWeather'),
    current: z.object({
      temp: z.number(),
      feels_like: z.number().nullable().optional(),
      humidity: z.number(),
      description: z.string(),
      icon: z.string().optional().default(''),
      wind_speed: z.number(),
    }),
    forecast: z.array(
      z.object({
        timestamp: z.string().optional().default(''),
        local_time: z.string(),
        temp: z.number(),
        description: z.string(),
        icon: z.string().optional().default(''),
      }),
    ),
  }),
);

export const NewsItemSchema = z.object({
  id: z.string().min(1),
  category: z.string().default('عمومی'),
  title: z.string().min(1),
  original_title: z.string().optional().default(''),
  summary: z.string().default(''),
  key_points: z.array(z.string()).default([]),
  topics: z.array(z.string()).default([]),
  importance: z.number().min(1).max(10).default(5),
  ai_enriched: z.boolean().default(false),
  lang: z.enum(['en', 'fa']).optional().default('en'),
  source: z.string().default(''),
  url: SafeUrlSchema,
  published_at: z.string().optional().default(''),
  image: ImageObjSchema,
  discussion_url: SafeUrlSchema.optional(),
  score: z.number().nullable().optional(),
  comments: z.number().nullable().optional(),
});

export const NewsEnvelopeSchema = makeEnvelope(
  z.object({
    categories: z.array(z.string()).default([]),
    items: z.array(NewsItemSchema).min(1),
  }),
);

export const HackerNewsEnvelopeSchema = makeEnvelope(
  z.object({
    items: z.array(NewsItemSchema).min(1),
  }),
);

export const SportsEnvelopeSchema = makeEnvelope(
  z.object({
    timezone: z.string().optional().default('Asia/Tehran'),
    groups: z.array(
      z.object({
        label: z.string(),
        matches: z.array(
          z.object({
            id: z.string(),
            sport: z.string().optional().default(''),
            home: z.string(),
            away: z.string(),
            home_score: z.number(),
            away_score: z.number(),
            start_time: z.string().optional().default(''),
            competition: z.string().optional().default(''),
            status: z.string().optional().default('ended'),
          }),
        ),
      }),
    ),
  }),
);

const TrackSchema = z.object({
  rank: z.number().optional(),
  title: z.string().min(1),
  artist: z.string().min(1),
  release_date: z.string().optional().default(''),
  url: SafeUrlSchema,
  source: z.string().optional().default(''),
  image: ImageObjSchema,
});

export const MusicEnvelopeSchema = makeEnvelope(
  z.object({
    featured: TrackSchema.nullable().optional(),
    chart: z.array(TrackSchema).default([]),
    new_releases: z.array(TrackSchema).default([]),
  }),
);

export const NasaEnvelopeSchema = makeEnvelope(
  z.object({
    date: z.string(),
    title: z.string().min(1),
    original_title: z.string().optional().default(''),
    explanation: z.string().min(1),
    original_explanation: z.string().optional().default(''),
    key_points: z.array(z.string()).default([]),
    topics: z.array(z.string()).default([]),
    ai_enriched: z.boolean().default(false),
    media_type: z.string().default('image'),
    image: ImageObjSchema,
    hd_url: SafeUrlSchema.optional().default(''),
    copyright: z.string().optional().default('NASA / APOD'),
    source_url: SafeUrlSchema,
  }),
);

export const LearningEnvelopeSchema = makeEnvelope(
  z.object({
    items: z
      .array(
        z.object({
          id: z.string(),
          title: z.string().min(1),
          summary: z.string().min(1),
          action: z.string().min(1),
          key_points: z.array(z.string()).default([]),
          topics: z.array(z.string()).default([]),
          source: z.string().optional().default(''),
          url: SafeUrlSchema.optional().default(''),
          ai_enriched: z.boolean().default(false),
        }),
      )
      .min(1),
  }),
);

export const VocabularyEnvelopeSchema = makeEnvelope(
  z.object({
    items: z
      .array(
        z.object({
          id: z.number(),
          word: z.string().min(1),
          translation: z.string().optional().default(''),
          part_of_speech: z.string().optional().default(''),
          definition: z.string().min(1),
          synonyms: z.array(z.string()).default([]),
          ipa: z.string().optional().default(''),
          audio_url: SafeUrlSchema.optional().default(''),
          examples: z.array(z.string()).default([]),
          example_source: z.string().optional().default(''),
          syllables: z
            .object({
              count: z.number(),
              parts: z.array(z.string()),
            })
            .nullable()
            .optional(),
          frequency: z.number().nullable().optional(),
          dictionary_source: SafeUrlSchema.optional().default(''),
        }),
      )
      .min(1),
  }),
);

const CalendarDaySchema = z.object({
  date_gregorian: z.string(),
  date_jalali: z.string(),
  is_holiday: z.boolean().nullable().optional(),
  events: z.array(z.string()).default([]),
  available: z.boolean().default(false),
});

export const CalendarEnvelopeSchema = makeEnvelope(
  z.object({
    date_gregorian: z.string(),
    date_jalali: z.string(),
    local_stamp: z.string().optional().default(''),
    timezone: z.string().optional().default('Asia/Tehran'),
    is_holiday: z.boolean().nullable().optional(),
    events: z.array(z.string()).default([]),
    available: z.boolean().default(false),
    source: z.string().optional().default('holidayapi.ir'),
    source_url: SafeUrlSchema.optional().default(''),
    days: z.record(CalendarDaySchema).optional(),
  }),
);

export const PoetryEnvelopeSchema = makeEnvelope(
  z.object({
    title: z.string().min(1),
    local_date: z.string().optional().default(''),
    couplets: z.array(z.tuple([z.string(), z.string()])).min(1),
    explanation: z.string().optional().default(''),
    explanation_label: z.string().optional().default(''),
    source: z.string().optional().default('گنجور'),
    source_url: SafeUrlSchema,
  }),
);

export const FunEnvelopeSchema = makeEnvelope(
  z.object({
    memes: z
      .array(
        z.object({
          id: z.string(),
          title: z.string(),
          image_url: SafeUrlSchema,
          post_url: SafeUrlSchema.optional().default(''),
          subreddit: z.string().optional().default(''),
          author: z.string().optional().default(''),
          ups: z.number().nullable().optional(),
          source: z.string().optional().default(''),
        }),
      )
      .default([]),
    xkcd: z
      .object({
        num: z.number(),
        title: z.string(),
        image_url: SafeUrlSchema,
        alt: z.string().optional().default(''),
        alt_fa: z.string().optional().default(''),
        date: z.string().optional().default(''),
        source_url: SafeUrlSchema.optional().default(''),
      })
      .nullable()
      .optional(),
    fact: z
      .object({
        id: z.string().optional().default(''),
        text: z.string(),
        text_fa: z.string().optional().default(''),
        source: z.string().optional().default(''),
      })
      .nullable()
      .optional(),
    jokes: z
      .array(
        z.object({
          id: z.string(),
          type: z.string(),
          category: z.string().optional().default(''),
          text: z.string(),
          setup: z.string().optional().default(''),
          delivery: z.string().optional().default(''),
        }),
      )
      .default([]),
  }),
);

export const YoutubeEnvelopeSchema = makeEnvelope(
  z.object({
    channels_checked: z.number().default(0),
    new_today_count: z.number().default(0),
    categories: z.array(z.string()).default([]),
    items: z
      .array(
        z.object({
          id: z.string().min(1),
          title: z.string().min(1),
          description: z.string().optional().default(''),
          url: SafeUrlSchema,
          thumbnail_url: SafeUrlSchema.optional().default(''),
          channel_name: z.string().optional().default(''),
          channel_handle: z.string().optional().default(''),
          category: z.string().optional().default('general'),
          lang: z.enum(['fa', 'en']).optional().default('en'),
          published_at: z.string().optional().default(''),
          is_new_today: z.boolean().optional().default(false),
          views: z.number().optional().default(0),
        }),
      )
      .min(1),
  }),
);

export const TelegramEnvelopeSchema = makeEnvelope(
  z.object({
    channels_checked: z.number().default(0),
    categories: z.array(z.string()).default([]),
    items: z
      .array(
        z.object({
          id: z.string().min(1),
          username: z.string().min(1),
          channel_name: z.string().optional().default(''),
          category: z.string().optional().default('general'),
          title: z.string().optional().default(''),
          text: z.string().min(1),
          url: SafeUrlSchema,
          image_url: SafeUrlSchema.optional().default(''),
          views: z.string().optional().default(''),
          published_at: z.string().optional().default(''),
        }),
      )
      .min(1),
  }),
);

export const DevDeskEnvelopeSchema = makeEnvelope(
  z.object({
    github_repos: z
      .array(
        z.object({
          name: z.string().optional().default(''),
          full_name: z.string().min(1),
          description: z.string().optional().default(''),
          url: SafeUrlSchema,
          stars: z.number().optional().default(0),
          language: z.string().optional().default(''),
          topics: z.array(z.string()).optional().default([]),
          created_at: z.string().optional().default(''),
        }),
      )
      .default([]),
    hf_models: z
      .array(
        z.object({
          id: z.string().min(1),
          pipeline_tag: z.string().optional().default(''),
          likes: z.number().optional().default(0),
          downloads: z.number().optional().default(0),
          url: SafeUrlSchema,
        }),
      )
      .default([]),
    hf_papers: z
      .array(
        z.object({
          id: z.string().optional().default(''),
          title: z.string().min(1),
          summary: z.string().optional().default(''),
          upvotes: z.number().optional().default(0),
          published_at: z.string().optional().default(''),
          url: SafeUrlSchema,
        }),
      )
      .default([]),
  }),
);

export const JobsEnvelopeSchema = makeEnvelope(
  z.object({
    candidate_headline: z.string().optional().default(''),
    preferred_locations: z.array(z.string()).optional().default([]),
    jobs: z
      .array(
        z.object({
          title: z.string().min(1),
          company: z.string().optional().default(''),
          location: z.string().optional().default(''),
          summary: z.string().optional().default(''),
          url: SafeUrlSchema,
          source: z.string().optional().default(''),
          match_score: z.number().optional().default(0),
          matched_skills: z.array(z.string()).optional().default([]),
        }),
      )
      .default([]),
    search_links: z
      .array(
        z.object({
          id: z.string().optional().default(''),
          name: z.string().min(1),
          provider: z.string().optional().default(''),
          url: SafeUrlSchema,
        }),
      )
      .default([]),
  }),
);

const GameItemSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(''),
  platform: z.string().optional().default('PC'),
  status: z.string().optional().default('free_now'),
  worth: z.string().optional().default('Free'),
  end_date: z.string().optional().default(''),
  image_url: SafeUrlSchema.optional().default(''),
  url: SafeUrlSchema,
});

export const GamesEnvelopeSchema = makeEnvelope(
  z.object({
    epic_free: z.array(GameItemSchema).default([]),
    giveaways: z.array(GameItemSchema).default([]),
  }),
);

export const MediaHubEnvelopeSchema = makeEnvelope(
  z.object({
    books: z
      .array(
        z.object({
          title: z.string().min(1),
          author: z.string().optional().default(''),
          year: z.union([z.number(), z.string()]).optional().default(''),
          cover_url: SafeUrlSchema.optional().default(''),
          url: SafeUrlSchema,
          source: z.string().optional().default('Open Library'),
        }),
      )
      .default([]),
    movies: z
      .array(
        z.object({
          title: z.string().min(1),
          overview: z.string().optional().default(''),
          release_date: z.string().optional().default(''),
          rating: z.number().optional().default(0),
          poster_url: SafeUrlSchema.optional().default(''),
          url: SafeUrlSchema,
          source: z.string().optional().default(''),
        }),
      )
      .default([]),
    series: z
      .array(
        z.object({
          title: z.string().min(1),
          overview: z.string().optional().default(''),
          release_date: z.string().optional().default(''),
          rating: z.number().optional().default(0),
          poster_url: SafeUrlSchema.optional().default(''),
          url: SafeUrlSchema,
          source: z.string().optional().default(''),
        }),
      )
      .default([]),
    daily_poem: z
      .object({
        poet: z.string().optional().default(''),
        title: z.string().min(1),
        lines: z.array(z.string()).min(1),
        source: z.string().optional().default('گنجور'),
        source_url: SafeUrlSchema,
      })
      .nullable()
      .optional(),
  }),
);

export const MarketsEnvelopeSchema = makeEnvelope(
  z.object({
    source: z.string().optional().default('TGJU'),
    items: z
      .array(
        z.object({
          id: z.string().min(1),
          name: z.string().min(1),
          unit: z.string().optional().default('تومان'),
          price: z.number(),
          change_pct: z.number().optional().default(0),
          direction: z.enum(['up', 'down', 'flat']).optional().default('flat'),
          updated_jalali: z.string().optional().default(''),
          history: z
            .array(
              z.object({
                date: z.string(),
                value: z.number(),
              }),
            )
            .min(1),
          source: z.string().optional().default('TGJU'),
        }),
      )
      .min(1),
  }),
);

export type Manifest = z.infer<typeof ManifestSchema>;
export type WeatherEnvelope = z.infer<typeof WeatherEnvelopeSchema>;
export type NewsEnvelope = z.infer<typeof NewsEnvelopeSchema>;
export type NewsItem = z.infer<typeof NewsItemSchema>;
export type HackerNewsEnvelope = z.infer<typeof HackerNewsEnvelopeSchema>;
export type SportsEnvelope = z.infer<typeof SportsEnvelopeSchema>;
export type MusicEnvelope = z.infer<typeof MusicEnvelopeSchema>;
export type NasaEnvelope = z.infer<typeof NasaEnvelopeSchema>;
export type LearningEnvelope = z.infer<typeof LearningEnvelopeSchema>;
export type VocabularyEnvelope = z.infer<typeof VocabularyEnvelopeSchema>;
export type CalendarEnvelope = z.infer<typeof CalendarEnvelopeSchema>;
export type PoetryEnvelope = z.infer<typeof PoetryEnvelopeSchema>;
export type FunEnvelope = z.infer<typeof FunEnvelopeSchema>;
export type YoutubeEnvelope = z.infer<typeof YoutubeEnvelopeSchema>;
export type TelegramEnvelope = z.infer<typeof TelegramEnvelopeSchema>;
export type DevDeskEnvelope = z.infer<typeof DevDeskEnvelopeSchema>;
export type JobsEnvelope = z.infer<typeof JobsEnvelopeSchema>;
export type GamesEnvelope = z.infer<typeof GamesEnvelopeSchema>;
export type MediaHubEnvelope = z.infer<typeof MediaHubEnvelopeSchema>;
export type MarketsEnvelope = z.infer<typeof MarketsEnvelopeSchema>;
