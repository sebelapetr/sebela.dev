from http import HTTPStatus
from typing import Any
from urllib.parse import quote

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.case_study_create import CaseStudyCreate
from ...models.error_response import ErrorResponse
from ...models.exploration_case_study import ExplorationCaseStudy
from ...types import UNSET, Response, Unset


def _get_kwargs(
    slug: str,
    *,
    body: CaseStudyCreate,
    sebela_provenance: str | Unset = UNSET,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}
    if not isinstance(sebela_provenance, Unset):
        headers["sebela-provenance"] = sebela_provenance

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/explorations/{slug}/case-study".format(
            slug=quote(str(slug), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ErrorResponse | ExplorationCaseStudy | None:
    if response.status_code == 201:
        response_201 = ExplorationCaseStudy.from_dict(response.json())

        return response_201

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 404:
        response_404 = ErrorResponse.from_dict(response.json())

        return response_404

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
    client: AuthenticatedClient,
    body: CaseStudyCreate,
    sebela_provenance: str | Unset = UNSET,
) -> Response[ErrorResponse | ExplorationCaseStudy]:
    """Create the case study of an exploration

     Stores the case study of the existing exploration named in the path. An exploration has at most one
    case study; a second one, also from a competing create, is a conflict. The narrative is one to 100
    typed content blocks (`{ type, props }`), each validated by its type; an unknown type or prop, HTML
    in a plain-text prop, a Markdown image or an unsafe diagram source is refused; nothing is loaded
    from outside the site, although Markdown links may point anywhere, and a figure block names uploaded
    images with alt text and a caption.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (CaseStudyCreate):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ExplorationCaseStudy]
    """

    kwargs = _get_kwargs(
        slug=slug,
        body=body,
        sebela_provenance=sebela_provenance,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    slug: str,
    *,
    client: AuthenticatedClient,
    body: CaseStudyCreate,
    sebela_provenance: str | Unset = UNSET,
) -> ErrorResponse | ExplorationCaseStudy | None:
    """Create the case study of an exploration

     Stores the case study of the existing exploration named in the path. An exploration has at most one
    case study; a second one, also from a competing create, is a conflict. The narrative is one to 100
    typed content blocks (`{ type, props }`), each validated by its type; an unknown type or prop, HTML
    in a plain-text prop, a Markdown image or an unsafe diagram source is refused; nothing is loaded
    from outside the site, although Markdown links may point anywhere, and a figure block names uploaded
    images with alt text and a caption.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (CaseStudyCreate):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ErrorResponse | ExplorationCaseStudy
    """

    return sync_detailed(
        slug=slug,
        client=client,
        body=body,
        sebela_provenance=sebela_provenance,
    ).parsed


async def asyncio_detailed(
    slug: str,
    *,
    client: AuthenticatedClient,
    body: CaseStudyCreate,
    sebela_provenance: str | Unset = UNSET,
) -> Response[ErrorResponse | ExplorationCaseStudy]:
    """Create the case study of an exploration

     Stores the case study of the existing exploration named in the path. An exploration has at most one
    case study; a second one, also from a competing create, is a conflict. The narrative is one to 100
    typed content blocks (`{ type, props }`), each validated by its type; an unknown type or prop, HTML
    in a plain-text prop, a Markdown image or an unsafe diagram source is refused; nothing is loaded
    from outside the site, although Markdown links may point anywhere, and a figure block names uploaded
    images with alt text and a caption.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (CaseStudyCreate):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ErrorResponse | ExplorationCaseStudy]
    """

    kwargs = _get_kwargs(
        slug=slug,
        body=body,
        sebela_provenance=sebela_provenance,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    slug: str,
    *,
    client: AuthenticatedClient,
    body: CaseStudyCreate,
    sebela_provenance: str | Unset = UNSET,
) -> ErrorResponse | ExplorationCaseStudy | None:
    """Create the case study of an exploration

     Stores the case study of the existing exploration named in the path. An exploration has at most one
    case study; a second one, also from a competing create, is a conflict. The narrative is one to 100
    typed content blocks (`{ type, props }`), each validated by its type; an unknown type or prop, HTML
    in a plain-text prop, a Markdown image or an unsafe diagram source is refused; nothing is loaded
    from outside the site, although Markdown links may point anywhere, and a figure block names uploaded
    images with alt text and a caption.

    Args:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        sebela_provenance (str | Unset): A short label of the tool or client making the write,
            such as `mcp-admin/update_content`, stored with its audit. Stated by the caller: never
            proof of who acted or that a human approved. A label outside the pattern is refused with
            `validation_failed` on `provenance`.
        body (CaseStudyCreate):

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
            body=body,
            sebela_provenance=sebela_provenance,
        )
    ).parsed
