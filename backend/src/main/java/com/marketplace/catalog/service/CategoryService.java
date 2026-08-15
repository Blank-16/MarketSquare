package com.marketplace.catalog.service;

import com.marketplace.catalog.dto.CategoryResponse;
import java.util.List;

public interface CategoryService {

    List<CategoryResponse> listAll();
}
