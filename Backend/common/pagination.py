"""
Pagination (§62).

Two sizes, because the two consumers want different things: an admin table
shows 25 rows and lets a user ask for 100, a public grid shows 12 and must
never be talked into returning the whole table.
"""

from __future__ import annotations

from collections import OrderedDict

from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class _BasePagination(PageNumberPagination):
    page_size_query_param = "page_size"
    page_query_param = "page"

    def get_paginated_response(self, data):
        # `page` / `pages` are not in DRF's default envelope and every admin
        # table needs them to render a pager without a second request.
        return Response(
            OrderedDict(
                [
                    ("count", self.page.paginator.count),
                    ("page", self.page.number),
                    ("pages", self.page.paginator.num_pages),
                    ("page_size", self.get_page_size(self.request)),
                    ("next", self.get_next_link()),
                    ("previous", self.get_previous_link()),
                    ("results", data),
                ]
            )
        )

    def get_paginated_response_schema(self, schema):
        return {
            "type": "object",
            "properties": {
                "count": {"type": "integer", "example": 42},
                "page": {"type": "integer", "example": 1},
                "pages": {"type": "integer", "example": 3},
                "page_size": {"type": "integer", "example": self.page_size},
                "next": {"type": "string", "nullable": True, "format": "uri"},
                "previous": {"type": "string", "nullable": True, "format": "uri"},
                "results": schema,
            },
        }


class AdminPagination(_BasePagination):
    page_size = 25
    max_page_size = 100


class LargeAdminPagination(_BasePagination):
    """For pickers — media and relation selectors in the admin panel (§118)."""

    page_size = 50
    max_page_size = 200


class PublicPagination(_BasePagination):
    page_size = 12
    max_page_size = 48
