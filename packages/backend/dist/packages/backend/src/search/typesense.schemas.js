"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allCollectionSchemas = exports.productsCollectionSchema = exports.contentCollectionSchema = void 0;
exports.contentCollectionSchema = {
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
            locale: 'fa',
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
    token_separators: ['-', '_', '.', ',', '،', '؛'],
};
exports.productsCollectionSchema = {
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
            locale: 'fa',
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
    token_separators: ['-', '_', '.', ',', '،', '؛'],
};
exports.allCollectionSchemas = [
    exports.contentCollectionSchema,
    exports.productsCollectionSchema,
];
//# sourceMappingURL=typesense.schemas.js.map