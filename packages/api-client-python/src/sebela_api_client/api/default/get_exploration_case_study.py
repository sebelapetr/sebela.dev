from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.exploration_case_study import ExplorationCaseStudy
from ...types import Response


def _get_kwargs(
    slug: str,
) -> dict[str, Any]:

    _kwargs: dict[str, Any] = {
        "method": "get",
        "url": "/v1/explorations/{slug}/case-study".format(
            slug=quote(str(slug), safe=""),
        ),
    }

    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ExplorationCaseStudy | None:
    if response.status_code == 200:
        response_200 = ExplorationCaseStudy.from_dict(response.json())

        return response_200

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

    if response.status_code == 429:
        response_429 = ErrorResponse.from_dict(response.json())

        return response_429

    if response.status_code == 500:
        response_500 = ErrorResponse.from_dict(response.json())

        return response_500

    if client.raise_on_unexpected_status:
        raise errors.UnexpectedStatus(response.status_code, response.content)
    else:
        return None


def _build_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> Response[ErrorResponse | ExplorationCaseStudy]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    slug: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ExplorationCaseStudy]:
    """Read the case study of an exploration

     The long-form narrative of the exploration and the person's role in it, as typed content blocks in
    reading order; Markdown text is returned as written, never as HTML. The exploration's own read
    carries the same case study.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ExplorationCaseStudy]
    """

    kwargs = _get_kwargs(
        slug=slug,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    slug: str,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ExplorationCaseStudy | None:
    """Read the case study of an exploration

     The long-form narrative of the exploration and the person's role in it, as typed content blocks in
    reading order; Markdown text is returned as written, never as HTML. The exploration's own read
    carries the same case study.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ExplorationCaseStudy
    """

    return sync_detailed(
        slug=slug,
        client=client,
    ).parsed


async def asyncio_detailed(
    slug: str,
    *,
    client: AuthenticatedClient | Client,
) -> Response[ErrorResponse | ExplorationCaseStudy]:
    """Read the case study of an exploration

     The long-form narrative of the exploration and the person's role in it, as typed content blocks in
    reading order; Markdown text is returned as written, never as HTML. The exploration's own read
    carries the same case study.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ExplorationCaseStudy]
    """

    kwargs = _get_kwargs(
        slug=slug,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    slug: str,
    *,
    client: AuthenticatedClient | Client,
) -> ErrorResponse | ExplorationCaseStudy | None:
    """Read the case study of an exploration

     The long-form narrative of the exploration and the person's role in it, as typed content blocks in
    reading order; Markdown text is returned as written, never as HTML. The exploration's own read
    carries the same case study.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ExplorationCaseStudy
    """

    return (
        await asyncio_detailed(
            slug=slug,
            client=client,
        )
    ).parsed
