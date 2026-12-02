from http import HTTPStatus
from typing import Any

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.error_response import ErrorResponse
from ...models.exploration import Exploration
from ...models.exploration_create import ExplorationCreate
from ...types import UNSET, Response, Unset


def _get_kwargs(
    *,
    body: ExplorationCreate,
    sebela_provenance: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(sebela_provenance, Unset):
        headers["sebela-provenance"] = sebela_provenance

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/explorations",
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | Exploration | None:
    if response.status_code == 201:
        response_201 = Exploration.from_dict(response.json())

        return response_201

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 409:
        response_409 = ErrorResponse.from_dict(response.json())

        return response_409

    if response.status_code == 413:
        response_413 = ErrorResponse.from_dict(response.json())

        return response_413

    if response.status_code == 415:
        response_415 = ErrorResponse.from_dict(response.json())

        return response_415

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
) -> Response[ErrorResponse | Exploration]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    *,
    client: AuthenticatedClient,
    body: ExplorationCreate,
    sebela_provenance: str | Unset = UNSET,
) -> Response[ErrorResponse | Exploration]:
    """Create an exploration

     Stores the exploration and its technology and topic links together or not at all. The technologies
    and topics are slugs of existing records; the slug is unique and stable, a taken slug is a conflict.
    A `built` or `tested` exploration may be selected for the homepage's Selected work at a
    `homepagePosition` shared with the projects; a selected `designed` one is refused on
    `selectedForHomepage`. `coverId` and `coverDarkId` attach uploaded image media; a PDF or unknown
    media is refused. `homepageCard` has no badge: the stored status is shown instead.

    Args:
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (ExplorationCreate):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | Exploration]
    """

    kwargs = _get_kwargs(
        body=body,
        sebela_provenance=sebela_provenance,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    *,
    client: AuthenticatedClient,
    body: ExplorationCreate,
    sebela_provenance: str | Unset = UNSET,
) -> ErrorResponse | Exploration | None:
    """Create an exploration

     Stores the exploration and its technology and topic links together or not at all. The technologies
    and topics are slugs of existing records; the slug is unique and stable, a taken slug is a conflict.
    A `built` or `tested` exploration may be selected for the homepage's Selected work at a
    `homepagePosition` shared with the projects; a selected `designed` one is refused on
    `selectedForHomepage`. `coverId` and `coverDarkId` attach uploaded image media; a PDF or unknown
    media is refused. `homepageCard` has no badge: the stored status is shown instead.

    Args:
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (ExplorationCreate):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | Exploration
    """

    return sync_detailed(
        client=client,
        body=body,
        sebela_provenance=sebela_provenance,
    ).parsed


async def asyncio_detailed(
    *,
    client: AuthenticatedClient,
    body: ExplorationCreate,
    sebela_provenance: str | Unset = UNSET,
) -> Response[ErrorResponse | Exploration]:
    """Create an exploration

     Stores the exploration and its technology and topic links together or not at all. The technologies
    and topics are slugs of existing records; the slug is unique and stable, a taken slug is a conflict.
    A `built` or `tested` exploration may be selected for the homepage's Selected work at a
    `homepagePosition` shared with the projects; a selected `designed` one is refused on
    `selectedForHomepage`. `coverId` and `coverDarkId` attach uploaded image media; a PDF or unknown
    media is refused. `homepageCard` has no badge: the stored status is shown instead.

    Args:
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (ExplorationCreate):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | Exploration]
    """

    kwargs = _get_kwargs(
        body=body,
        sebela_provenance=sebela_provenance,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    *,
    client: AuthenticatedClient,
    body: ExplorationCreate,
    sebela_provenance: str | Unset = UNSET,
) -> ErrorResponse | Exploration | None:
    """Create an exploration

     Stores the exploration and its technology and topic links together or not at all. The technologies
    and topics are slugs of existing records; the slug is unique and stable, a taken slug is a conflict.
    A `built` or `tested` exploration may be selected for the homepage's Selected work at a
    `homepagePosition` shared with the projects; a selected `designed` one is refused on
    `selectedForHomepage`. `coverId` and `coverDarkId` attach uploaded image media; a PDF or unknown
    media is refused. `homepageCard` has no badge: the stored status is shown instead.

    Args:
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (ExplorationCreate):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | Exploration
    """

    return (
        await asyncio_detailed(
            client=client,
            body=body,
            sebela_provenance=sebela_provenance,
        )
    ).parsed
