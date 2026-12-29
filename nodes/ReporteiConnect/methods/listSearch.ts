import type { IDataObject, ILoadOptionsFunctions, INodeListSearchResult } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { NETWORK_SLUGS } from '../resources/post/networks';
import { apiRequest, CUSTOMER_TOKEN_HEADER } from '../shared/transport';

interface Page<T> {
	data: T[];
	meta: { current_page: number; last_page: number };
}

interface Integration {
	uuid: string;
	source_name: string;
	integration: { name: string; slug: string };
}

interface Post {
	uuid: string;
	external_reference: string;
	source_name: string;
	status: string;
	permalink: string | null;
}

const PER_PAGE = 50;

export function getCustomerHeaders(context: ILoadOptionsFunctions): IDataObject {
	const customerToken = context.getCurrentNodeParameter('customerToken') as string | undefined;
	if (!customerToken) {
		throw new NodeOperationError(context.getNode(), "Fill 'Customer Token' to load this list", {
			description:
				'When the token comes from an expression, run the previous nodes first, or choose the ID mode.',
		});
	}
	return { [CUSTOMER_TOKEN_HEADER]: customerToken };
}

const nextPage = ({ meta }: Page<unknown>) =>
	meta.current_page < meta.last_page ? String(meta.current_page + 1) : undefined;

export async function getCustomers(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(this, 'GET', '/customers', {
		qs: { per_page: PER_PAGE, page: paginationToken ?? 1, ...(filter && { name: filter }) },
	});
	const page = response as unknown as Page<{ uuid: string; name: string }>;

	return {
		results: page.data.map(({ uuid, name }) => ({ name, value: uuid })),
		paginationToken: nextPage(page),
	};
}

export async function getIntegrations(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(this, 'GET', '/customer-integrations', {
		headers: getCustomerHeaders(this),
		qs: {
			status: 'active',
			per_page: PER_PAGE,
			page: paginationToken ?? 1,
			...(filter && { source_name: filter }),
		},
	});
	const page = response as unknown as Page<Integration>;

	const isPost = this.getCurrentNodeParameter('resource') === 'post';
	const slugs = isPost
		? NETWORK_SLUGS[this.getCurrentNodeParameter('network') as string]
		: [this.getCurrentNodeParameter('platform') as string].filter(Boolean);

	return {
		results: page.data
			.filter(({ integration }) => !slugs?.length || slugs.includes(integration.slug))
			.map(({ uuid, source_name, integration }) => ({
				name: `${source_name} (${integration.name})`,
				value: uuid,
			})),
		paginationToken: nextPage(page),
	};
}

export async function getPosts(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(this, 'GET', '/posts', {
		headers: getCustomerHeaders(this),
		qs: {
			per_page: PER_PAGE,
			page: paginationToken ?? 1,
			...(filter && { external_reference: filter }),
		},
	});
	const page = response as unknown as Page<Post>;

	return {
		results: page.data.map(({ uuid, external_reference, source_name, status, permalink }) => ({
			name: `${external_reference} (${source_name}, ${status})`,
			value: uuid,
			...(permalink && { url: permalink }),
		})),
		paginationToken: nextPage(page),
	};
}

export async function getPinterestBoards(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const response = await apiRequest.call(this, 'GET', '/posts/pinterest/boards', {
		headers: getCustomerHeaders(this),
		qs: {
			customer_integration: this.getCurrentNodeParameter('integrationId', { extractValue: true }),
		},
	});
	const boards = response.boards as unknown as Array<{ id: string; name: string }>;

	return {
		results: boards
			.filter(({ name }) => !filter || name.toLowerCase().includes(filter.toLowerCase()))
			.map(({ id, name }) => ({ name, value: id })),
	};
}
