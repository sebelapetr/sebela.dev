from http import HTTPStatus
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx2

from ... import errors
from ...client import AuthenticatedClient, Client
from ...models.chat_status_report import ChatStatusReport
from ...models.chat_status_reported import ChatStatusReported
from ...models.error_response import ErrorResponse
from ...types import Response


def _get_kwargs(
    operation_id: UUID,
    *,
    body: ChatStatusReport,
) -> dict[str, Any]:
    headers: dict[str, Any] = {}

    _kwargs: dict[str, Any] = {
        "method": "post",
        "url": "/v1/internal/chat/operations/{operation_id}/status".format(
            operation_id=quote(str(operation_id), safe=""),
        ),
    }

    _kwargs["json"] = body.to_dict()

    headers["Content-Type"] = "application/json"

    _kwargs["headers"] = headers
    return _kwargs


def _parse_response(
    *, client: AuthenticatedClient | Client, response: httpx2.Response
) -> ChatStatusReported | ErrorResponse | None:
    if response.status_code == 200:
        response_200 = ChatStatusReported.from_dict(response.json())

        return response_200

    if response.status_code == 400:
        response_400 = ErrorResponse.from_dict(response.json())

        return response_400

    if response.status_code == 401:
        response_401 = ErrorResponse.from_dict(response.json())

        return response_401

    if response.status_code == 403:
        response_403 = ErrorResponse.from_dict(response.json())

        return response_403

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
) -> Response[ChatStatusReported | ErrorResponse]:
    return Response(
        status_code=HTTPStatus(response.status_code),
        content=response.content,
        headers=response.headers,
        parsed=_parse_response(client=client, response=response),
    )


def sync_detailed(
    operation_id: UUID,
    *,
    client: AuthenticatedClient,
    body: ChatStatusReport,
) -> Response[ChatStatusReported | ErrorResponse]:
    """Report a live stage of a chat answer

     Internal: the AI service reports each stage of a claimed answer as it reaches it. The body names
    only an enumerated code, for `reading` alone one read tool, and on any stage optionally the answer's
    language (`en` or `cs`; the first stage naming one decides it); the API stamps the time and streams
    the stage to the visitor between the answer's start and its content. `recorded` is `false`, and
    nothing is shown, once the answer is over or cleared, after its `done` stage or past 64 stages; that
    is no error.

    Args:
        operation_id (UUID):
        body (ChatStatusReport):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ChatStatusReported | ErrorResponse]
    """

    kwargs = _get_kwargs(
        operation_id=operation_id,
        body=body,
    )

    response = client.get_httpx_client().request(
        **kwargs,
    )

    return _build_response(client=client, response=response)


def sync(
    operation_id: UUID,
    *,
    client: AuthenticatedClient,
    body: ChatStatusReport,
) -> ChatStatusReported | ErrorResponse | None:
    """Report a live stage of a chat answer

     Internal: the AI service reports each stage of a claimed answer as it reaches it. The body names
    only an enumerated code, for `reading` alone one read tool, and on any stage optionally the answer's
    language (`en` or `cs`; the first stage naming one decides it); the API stamps the time and streams
    the stage to the visitor between the answer's start and its content. `recorded` is `false`, and
    nothing is shown, once the answer is over or cleared, after its `done` stage or past 64 stages; that
    is no error.

    Args:
        operation_id (UUID):
        body (ChatStatusReport):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ChatStatusReported | ErrorResponse
    """

    return sync_detailed(
        operation_id=operation_id,
        client=client,
        body=body,
    ).parsed


async def asyncio_detailed(
    operation_id: UUID,
    *,
    client: AuthenticatedClient,
    body: ChatStatusReport,
) -> Response[ChatStatusReported | ErrorResponse]:
    """Report a live stage of a chat answer

     Internal: the AI service reports each stage of a claimed answer as it reaches it. The body names
    only an enumerated code, for `reading` alone one read tool, and on any stage optionally the answer's
    language (`en` or `cs`; the first stage naming one decides it); the API stamps the time and streams
    the stage to the visitor between the answer's start and its content. `recorded` is `false`, and
    nothing is shown, once the answer is over or cleared, after its `done` stage or past 64 stages; that
    is no error.

    Args:
        operation_id (UUID):
        body (ChatStatusReport):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        Response[ChatStatusReported | ErrorResponse]
    """

    kwargs = _get_kwargs(
        operation_id=operation_id,
        body=body,
    )

    response = await client.get_async_httpx_client().request(**kwargs)

    return _build_response(client=client, response=response)


async def asyncio(
    operation_id: UUID,
    *,
    client: AuthenticatedClient,
    body: ChatStatusReport,
) -> ChatStatusReported | ErrorResponse | None:
    """Report a live stage of a chat answer

     Internal: the AI service reports each stage of a claimed answer as it reaches it. The body names
    only an enumerated code, for `reading` alone one read tool, and on any stage optionally the answer's
    language (`en` or `cs`; the first stage naming one decides it); the API stamps the time and streams
    the stage to the visitor between the answer's start and its content. `recorded` is `false`, and
    nothing is shown, once the answer is over or cleared, after its `done` stage or past 64 stages; that
    is no error.

    Args:
        operation_id (UUID):
        body (ChatStatusReport):

    Raises:
        errors.UnexpectedStatus: If the server returns an undocumented status code and Client.raise_on_unexpected_status is True.
        httpx2.TimeoutException: If the request takes longer than Client.timeout.

    Returns:
        ChatStatusReported | ErrorResponse
    """

    return (
        await asyncio_detailed(
            operation_id=operation_id,
            client=client,
            body=body,
        )
    ).parsed
