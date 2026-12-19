package com.ylurexon.backend.controller;

import com.ylurexon.backend.service.StoreService;
import com.ylurexon.backend.service.StoreService.Product;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
public class StoreController {
    private final StoreService store;
    public StoreController(StoreService store){this.store=store;}
    @GetMapping("/health") public Object health(){return store.health();}
    @GetMapping("/api/store/products") public Object products(){return store.products();}
    @GetMapping("/api/store/me") public Object profile(Principal user){return store.profile(user.getName());}
    public record Selection(@Min(0) @Max(20) int quantity, boolean saved){}
    @PutMapping("/api/store/me/{id}")
    public void select(Principal user,@PathVariable long id,@Valid @RequestBody Selection item){
        store.select(user.getName(),id,item.quantity(),item.saved());
    }
    @PostMapping("/api/store/orders")
    public Object checkout(Principal user,@RequestBody Map<Long,Integer> expected){
        return store.checkout(user.getName(),expected);
    }
    @GetMapping("/api/store/admin/orders") public Object orders(){return store.orders();}
    @PutMapping("/api/store/admin/orders/{id}")
    public void advance(@PathVariable long id){store.advance(id);}
    @PostMapping("/api/store/admin/products")
    public void create(@Valid @RequestBody Product product){store.save(null,product);}
    @PutMapping("/api/store/admin/products/{id}")
    public void edit(@PathVariable long id,@Valid @RequestBody Product product){store.save(id,product);}
    @DeleteMapping("/api/store/admin/products/{id}")
    public void remove(@PathVariable long id){store.remove(id);}
}
