export type MediaType = 'movie' | 'tv';

export type WatchStatus = 'watchlist' | 'watching' | 'completed' | 'dropped';

export interface MediaItem {
  id: number;
  title: string; // Movie title or TV name
  original_title?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  media_type: MediaType;
  release_date?: string; // Movies
  first_air_date?: string; // Series
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  popularity?: number;
  origin_country?: string[];
  original_language?: string;
  watch_providers?: WatchProvider[];
  upcoming_date?: string | null;
  upcoming_label?: string;
  upcoming_season?: number;
  is_english_overview?: boolean;
  release_service?: string;
  networks?: { id: number; name: string; logo_path: string | null }[];
  imdb_id?: string | null;
  imdb_rating?: number | null;
}

export interface PersonSearchResult {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department?: string;
  known_for?: {
    id: number;
    title?: string;
    name?: string;
    media_type: MediaType;
    poster_path?: string | null;
  }[];
}

export interface PersonDetails {
  id: number;
  name: string;
  profile_path: string | null;
  biography?: string;
  known_for_department?: string;
  place_of_birth?: string;
  birthday?: string;
  deathday?: string;
  imdb_id?: string;
  also_known_as?: string[];
}

export interface PersonCreditItem extends MediaItem {
  character?: string;
  job?: string;
  department?: string;
  roles?: string[];
}

export interface PersonGroupedCredits {
  all: PersonCreditItem[];
  acting: PersonCreditItem[];
  directing: PersonCreditItem[];
  writing: PersonCreditItem[];
}

export interface LiveSearchResults {
  titles: MediaItem[];
  actors: PersonSearchResult[];
}

export type MovieMonetizationFilter = 'all' | 'flatrate' | 'theatrical' | 'rent_buy';

export interface DiscoverFilters {
  mediaType?: 'all' | 'movie' | 'tv';
  providerIds?: number[];
  genreId?: number;
  genreIds?: number[];
  minRating?: number;
  year?: number;
  yearFrom?: number;
  yearTo?: number;
  sortBy?: string;
  page?: number;
  originalLanguage?: string;
  monetizationType?: MovieMonetizationFilter;
  newReleasesOnly?: boolean;
}

export interface Episode {
  id: number;
  episode_number: number;
  season_number: number;
  name: string;
  overview: string;
  air_date: string | null;
  still_path: string | null;
  vote_average: number;
  runtime?: number;
  is_english_overview?: boolean;
}

export interface Season {
  id: number;
  season_number: number;
  name: string;
  overview: string;
  poster_path: string | null;
  air_date: string | null;
  episode_count: number;
  episodes?: Episode[];
  is_english_overview?: boolean;
}

export interface WatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string;
}

export interface Video {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
}

export interface MediaCollection {
  id: number;
  name: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  parts: MediaItem[];
}

export interface MediaDetail extends MediaItem {
  tagline?: string;
  status?: string;
  runtime?: number; // Movie duration in minutes
  number_of_seasons?: number; // TV
  number_of_episodes?: number; // TV
  seasons?: Season[];
  collection?: MediaCollection;
  created_by?: {
    id: number;
    name: string;
    profile_path: string | null;
  }[];
  directors?: {
    id: number;
    name: string;
    profile_path?: string | null;
  }[];
  writers?: {
    id: number;
    name: string;
    job?: string;
    profile_path?: string | null;
  }[];
  credits?: {
    cast: {
      id: number;
      name: string;
      character: string;
      profile_path: string | null;
    }[];
  };
  videos?: Video[];
  streaming_info?: {
    link?: string;
    flatrate?: WatchProvider[];
    rent?: WatchProvider[];
    buy?: WatchProvider[];
  };
  recommendations?: MediaItem[];
  next_episode_to_air?: {
    id: number;
    name: string;
    overview: string;
    air_date: string | null;
    episode_number: number;
    season_number: number;
    still_path?: string | null;
  } | null;
  last_episode_to_air?: {
    id: number;
    name: string;
    overview: string;
    air_date: string | null;
    episode_number: number;
    season_number: number;
    still_path?: string | null;
  } | null;
}

export interface UserMediaRecord {
  id?: string;
  user_id?: string;
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  status: WatchStatus;
  user_rating?: number | null; // 1-10
  notes?: string;
  created_at?: string;
  updated_at?: string;
  // Denormalized TV progress
  current_season?: number;
  current_episode?: number;
  // Cached series metadata for quick display
  total_episodes_in_season?: number;
  runtime?: number;
  next_air_date?: string | null;
}

export interface WatchedEpisodeRecord {
  id?: string;
  user_id?: string;
  tmdb_id: number;
  season_number: number;
  episode_number: number;
  watched_at?: string;
}

export interface LibraryProviderInfo {
  stream: WatchProvider[]; // Svenska flatrate + free + ads (normaliserade & deduplicerade)
  rent: WatchProvider[];
  buy: WatchProvider[];
  link?: string;
}

export type AvailabilityCategory =
  | 'watchable'
  | 'other_service'
  | 'rent_buy_only'
  | 'unavailable';

export interface CustomListItem {
  id: string;
  list_id: string;
  user_id?: string;
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_year?: string | null;
  position: number;
  note?: string | null;
  added_at: string;
}

export interface CustomList {
  id: string;
  user_id?: string;
  title: string;
  description?: string | null;
  is_ranked: boolean;
  items: CustomListItem[];
  created_at: string;
  updated_at: string;
  _synced?: boolean;
}

export interface CustomListMediaInput {
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_year?: string | null;
  note?: string | null;
}
