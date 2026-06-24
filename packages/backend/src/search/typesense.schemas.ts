import { CollectionCreateSchema } from 'typesense/lib/Typesense/Collections';

/**
 * Content collection schema for Typesense
 * Supports Persian text search with fuzzy matching
 */
export const contentCollectionSchema: CollectionCreateSchema = {
  name: 'content',
  fields: [
    {
      name: 'id',
      type: 'string',
      facet: false,
    },
    {
      name: 'userId',
      type: 'string',
      facet: true,
      index: true,
    },
    {
      name: 'title',
      type: 'string',
      facet: false,
      index: true,
      locale: 'fa', // Persian locale for text processing
    },
    {
      name: 'description',
      type: 'string',
      facet: false,
      index: true,
      locale: 'fa',
      optional: true,
    },
    {
      name: 'type',
      type: 'string',
      facet: true,
      index: true,
    },
    {
      name: 'tags',
      type: 'string[]',
      facet: true,
      index: true,
      locale: 'fa',
      optional: true,
    },
    {
      name: 'category',
      type: 'string',
      facet: true,
      index: true,
      locale: 'fa',
      optional: true,
    },
    {
      name: 'createdAt',
      type: 'int64',
      facet: false,
      index: true,
    },
    {
      name: 'viewCount',
      type: 'int32',
      facet: false,
      index: true,
    },
  ],
  default_sorting_field: 'viewCount',
  token_separators: ['-', '_', '.', ',', '،', '؛'], // Include Persian punctuation
};

/**
 * Products collection schema for Typesense
 * Supports Persian text search with faceted filtering
 */
export const productsCollectionSchema: CollectionCreateSchema = {
  name: 'products',
  fields: [
    {
      name: 'id',
      type: 'string',
      facet: false,
    },
    {
      name: 'userId',
      type: 'string',
      facet: true,
      index: true,
    },
    {
      name: 'name',
      type: 'string',
      facet: false,
      index: true,
      locale: 'fa', // Persian locale for text processing
    },
    {
      name: 'description',
      type: 'string',
      facet: false,
      index: true,
      locale: 'fa',
    },
    {
      name: 'price',
      type: 'float',
      facet: true,
      index: true,
    },
    {
      name: 'category',
      type: 'string',
      facet: true,
      index: true,
      locale: 'fa',
    },
    {
      name: 'tags',
      type: 'string[]',
      facet: true,
      index: true,
      locale: 'fa',
      optional: true,
    },
    {
      name: 'status',
      type: 'string',
      facet: true,
      index: true,
    },
    {
      name: 'sku',
      type: 'string',
      facet: false,
      index: true,
      optional: true,
    },
  ],
  default_sorting_field: 'price',
  token_separators: ['-', '_', '.', ',', '،', '؛'], // Include Persian punctuation
};

/**
 * List of all collection schemas to be initialized
 */
export const allCollectionSchemas = [
  contentCollectionSchema,
  productsCollectionSchema,
];
