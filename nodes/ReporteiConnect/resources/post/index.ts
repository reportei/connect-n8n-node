import type { INodeProperties } from 'n8n-workflow';
import { formatDates } from '../../shared/dates';
import { customerTokenField, integrationField, uuidMode } from '../../shared/descriptions';
import { throwOnRefusal } from '../../shared/transport';
import { DATE_FIELDS, optionalNetworkFields, requiredNetworkFields } from './networkFields';
import { addIdempotencyKey, dropEmptyValues } from './request';

const showForPost = { resource: ['post'] };
const showForPublish = { ...showForPost, operation: ['publish'] };
const showForGet = { ...showForPost, operation: ['get'] };

export const postDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: showForPost },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get post',
				description: 'Retrieve a post and the state of its publishing',
				routing: {
					request: { method: 'GET' },
					output: {
						postReceive: [
							throwOnRefusal,
							{ type: 'rootProperty', properties: { property: 'post' } },
						],
					},
				},
			},
			{
				name: 'Publish',
				value: 'publish',
				action: 'Publish post',
				description: 'Publish a post now to an account the customer connected',
				routing: {
					request: { method: 'POST', url: '/posts' },
					send: { preSend: [formatDates(...DATE_FIELDS), dropEmptyValues, addIdempotencyKey] },
					output: {
						postReceive: [
							throwOnRefusal,
							{ type: 'rootProperty', properties: { property: 'post' } },
						],
					},
				},
			},
		],
		default: 'publish',
	},
	{
		displayName:
			"Publishing continues after this step. Follow it with the Reportei Connect Trigger (post events) or with Post: Get, until the status is 'published' or 'failed'.",
		name: 'publishNotice',
		type: 'notice',
		default: '',
		displayOptions: { show: showForPublish },
	},
	customerTokenField({ ...showForPost, operation: ['publish', 'get'] }),
	{
		displayName: 'Post',
		name: 'postId',
		type: 'resourceLocator',
		required: true,
		default: { mode: 'list', value: '' },
		displayOptions: { show: showForGet },
		typeOptions: { loadOptionsDependsOn: ['customerToken'] },
		description: "The post to retrieve. The ID is the 'uuid' that Post: Publish returns.",
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'getPosts',
					searchable: true,
					searchFilterRequired: false,
				},
				hint: 'The search matches the whole external reference',
			},
			uuidMode('e.g. 5f0c2a8e-7d1b-4c3e-9a4f-1b2c3d4e5f60'),
		],
		routing: { request: { url: '=/posts/{{ toPathSegment($value) }}' } },
	},
	{
		displayName: 'Network',
		name: 'network',
		type: 'options',
		noDataExpression: true,
		required: true,
		options: [
			{ name: 'Facebook', value: 'facebook' },
			{ name: 'Google Business Profile', value: 'google_my_business' },
			{ name: 'Instagram', value: 'instagram' },
			{ name: 'LinkedIn', value: 'linkedin' },
			{ name: 'Pinterest', value: 'pinterest' },
			{ name: 'Threads', value: 'threads' },
			{ name: 'TikTok', value: 'tiktok' },
			{ name: 'YouTube', value: 'youtube' },
		],
		default: 'instagram',
		displayOptions: { show: showForPublish },
		description: 'The network of the integration, which defines the fields below',
	},
	integrationField(showForPublish, {
		send: { type: 'query', property: 'customer_integration' },
	}),
	{
		displayName: 'External Reference',
		name: 'externalReference',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. post-4410',
		displayOptions: { show: showForPublish },
		description:
			'The ID of the post in your system, up to 100 characters. The same reference is never published twice to the same account.',
		routing: {
			send: { type: 'body', property: 'external_reference', value: '={{ $value?.toString() }}' },
		},
	},
	{
		displayName: 'Format',
		name: 'format',
		type: 'options',
		noDataExpression: true,
		required: true,
		options: [
			{ name: 'Feed', value: 'feed' },
			{ name: 'Reels', value: 'reels', description: 'One video' },
			{ name: 'Story', value: 'story', description: 'One image or video, without caption' },
		],
		default: 'feed',
		displayOptions: { show: { ...showForPublish, network: ['facebook', 'instagram'] } },
		description: 'Where the post appears. A single video goes as Reels.',
		routing: { send: { type: 'body', property: 'format' } },
	},
	{
		displayName: 'Format',
		name: 'format',
		type: 'options',
		noDataExpression: true,
		required: true,
		options: [
			{ name: 'Photo', value: 'photo', description: 'From 1 to 35 images' },
			{ name: 'Video', value: 'feed', description: 'One video' },
		],
		default: 'feed',
		displayOptions: { show: { ...showForPublish, network: ['tiktok'] } },
		description: 'The type of the post',
		routing: { send: { type: 'body', property: 'format' } },
	},
	{
		displayName: 'Format',
		name: 'format',
		type: 'hidden',
		default: 'feed',
		displayOptions: {
			show: {
				...showForPublish,
				network: ['google_my_business', 'linkedin', 'pinterest', 'threads'],
			},
		},
		routing: { send: { type: 'body', property: 'format', value: 'feed' } },
	},
	{
		displayName: 'Format',
		name: 'format',
		type: 'hidden',
		default: 'shorts',
		displayOptions: { show: { ...showForPublish, network: ['youtube'] } },
		routing: { send: { type: 'body', property: 'format', value: 'shorts' } },
	},
	...requiredNetworkFields(showForPublish),
	{
		displayName: 'Media',
		name: 'media',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true, sortable: true },
		placeholder: 'Add Media',
		default: {},
		displayOptions: { show: showForPublish },
		description:
			'The files of the post, in order. Required, except for a text post on Facebook, Threads, LinkedIn and Google Business Profile.',
		options: [
			{
				displayName: 'File',
				name: 'file',
				values: [
					{
						displayName: 'Type',
						name: 'type',
						type: 'options',
						options: [
							{ name: 'Document', value: 'document', description: 'LinkedIn only' },
							{ name: 'Image', value: 'image' },
							{ name: 'Video', value: 'video' },
						],
						default: 'image',
						routing: { send: { type: 'body', property: '=media[{{$index}}].type' } },
					},
					{
						displayName: 'URL',
						name: 'url',
						type: 'string',
						default: '',
						placeholder: 'e.g. https://example.com/image.png',
						description: 'A public https address that the network can download',
						routing: { send: { type: 'body', property: '=media[{{$index}}].url' } },
					},
					{
						displayName: 'Alt Text',
						name: 'altText',
						type: 'string',
						default: '',
						displayOptions: {
							hide: { '/network': ['youtube', 'tiktok', 'google_my_business'] },
						},
						description: 'A description of the file for people who cannot see it',
						routing: { send: { type: 'body', property: '=media[{{$index}}].alt_text' } },
					},
					{
						displayName: 'Tagged Users',
						name: 'userTags',
						type: 'fixedCollection',
						typeOptions: { multipleValues: true },
						placeholder: 'Add User',
						default: {},
						displayOptions: { show: { '/network': ['instagram'] } },
						description: 'Up to 20 accounts to tag on this file',
						options: [
							{
								displayName: 'User',
								name: 'user',
								values: [
									{
										displayName: 'Horizontal Position',
										name: 'x',
										type: 'string',
										default: '',
										placeholder: 'e.g. 0.5',
										description:
											"From 0 (left) to 1 (right), together with 'Vertical Position'. Images only.",
									},
									{
										displayName: 'Username',
										name: 'username',
										type: 'string',
										default: '',
										placeholder: 'e.g. n8n',
										description: 'The username, without @',
									},
									{
										displayName: 'Vertical Position',
										name: 'y',
										type: 'string',
										default: '',
										placeholder: 'e.g. 0.5',
										description:
											"From 0 (top) to 1 (bottom), together with 'Horizontal Position'. Images only.",
									},
								],
							},
						],
						routing: {
							send: {
								type: 'body',
								property: '=media[{{$index}}].user_tags',
								value:
									"={{ ($value.user ?? []).map(({ username, x, y }) => ({ username, x: x === '' ? '' : Number(x), y: y === '' ? '' : Number(y) })) }}",
							},
						},
					},
				],
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: showForPublish },
		options: [
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				description: 'The text of the post. Stories do not accept it.',
				routing: { send: { type: 'body', property: 'caption' } },
			},
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				placeholder: 'e.g. post-4410',
				description:
					'A key of yours, unique per post, up to 255 characters. Sending the same post again with the same key returns the first result instead of publishing again. Without it, the node creates one per execution and item, which covers Retry On Fail.',
			},
		],
	},
	...optionalNetworkFields(showForPublish),
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		displayOptions: { show: { ...showForPost, operation: ['publish', 'get'] } },
		description: 'Whether to return a simplified version of the response instead of the raw data',
		routing: {
			output: {
				postReceive: [
					{
						type: 'setKeyValue',
						enabled: '={{ $value }}',
						properties: {
							uuid: '={{ $responseItem.uuid }}',
							status: '={{ $responseItem.status }}',
							permalink: '={{ $responseItem.permalink }}',
							external_reference: '={{ $responseItem.external_reference }}',
							integration_slug: '={{ $responseItem.integration_slug }}',
							source_name: '={{ $responseItem.source_name }}',
							format: '={{ $responseItem.format }}',
							caption: '={{ $responseItem.caption }}',
							published_at: '={{ $responseItem.publishing?.published_at ?? null }}',
							publishing_error: '={{ $responseItem.publishing?.error ?? null }}',
						},
					},
				],
			},
		},
	},
];
