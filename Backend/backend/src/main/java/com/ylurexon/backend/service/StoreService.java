package com.ylurexon.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.Assert;

@Service
public class StoreService {
    private final JdbcTemplate db;
    private final ObjectMapper mapper;
    public StoreService(JdbcTemplate db,ObjectMapper mapper){this.db=db;this.mapper=mapper;}
    public Object health(){return Map.of("database",db.queryForObject("select 1",Integer.class));}
    public Object products(){return db.queryForList("select * from listings where active order by id");}
    private long lockCustomer(String email){
        return db.queryForObject("select id from users where email=? for update",Long.class,email);
    }
    public Object profile(String email){
        var user=db.queryForMap("select id,name,email,role from users where email=?",email);
        user.put("selections",db.queryForList("select product,quantity,saved from selections join listings on product=id where active and customer=?",user.get("id")));
        user.put("orders",db.queryForList("select * from purchases where customer=? order by id desc",user.get("id")));
        return user;
    }
    @Transactional
    public void select(String email,long id,int quantity,boolean saved){
        long customer=lockCustomer(email);
        int rows=db.update("""
            insert into selections(customer,product,quantity,saved)
            select ?,id,?,? from listings where id=? and active and stock>=?
            on conflict(customer,product) do update set quantity=excluded.quantity,saved=excluded.saved
            """,customer,quantity,saved,id,quantity);
        Assert.isTrue(rows==1,"Unavailable");
    }
    @Transactional
    public Object checkout(String email,Map<Long,Integer> expected){
        long customer=lockCustomer(email);
        var lines=db.queryForList("""
            select id,brand,name,price,quantity from listings join selections on product=id
            where customer=? and quantity>0 and active order by id for update of listings
            """,customer);
        Assert.isTrue(!lines.isEmpty() && lines.size()==expected.size(),"Cart changed");
        long total=0;
        for(var line:lines){
            long id=(Long)line.get("id");
            int qty=(Integer)line.get("quantity");
            Assert.isTrue(Objects.equals(expected.get(id),qty),"Quantity changed");
            Assert.isTrue(db.update("update listings set stock=stock-? where id=? and stock>=?",qty,id,qty)==1,"Unavailable");
            total+=(Long)line.get("price")*qty;
        }
        db.update("update selections set quantity=0 where customer=?",customer);
        try{
            return db.queryForMap("insert into purchases(customer,total,items) values(?,?,?) returning *",customer,total,mapper.writeValueAsString(lines));
        }catch(com.fasterxml.jackson.core.JsonProcessingException ex){throw new IllegalStateException(ex);}
    }
    public Object orders(){return db.queryForList("select * from purchases order by id desc");}
    public void advance(long id){
        Assert.isTrue(db.update("""
            update purchases set status=case status when 'Placed' then 'Shipped' else 'Delivered' end
            where id=? and status in ('Placed','Shipped')
            """,id)==1,"Invalid order");
    }
    public record Product(@NotBlank @Size(max=100) String name,@NotBlank String brand,@NotBlank String category,
        @Min(1500) @Max(2100) int year,@NotBlank String history,@Positive @Max(100000000) long price,
        @NotBlank String movement,@NotBlank String size,@NotBlank String water,
        @NotBlank @Pattern(regexp="(/images/[^ ]+|https://[^ ]+)") String image,
        @Min(0) @Max(100000) int stock,String reference,
        @Pattern(regexp="(https://[^ ]+)?") String source){}
    public void save(Long id,Product p){
        Object[] values={p.name,p.brand,p.category,p.year,p.history,p.price,p.movement,p.size,p.water,p.image,p.stock,p.reference,p.source};
        if(id==null){
            db.update("insert into listings(name,brand,category,year,history,price,movement,size,water,image,stock,reference,source) values(?,?,?,?,?,?,?,?,?,?,?,?,?)",values);
        }else{
            var args=Arrays.copyOf(values,14);
            args[13]=id;
            Assert.isTrue(db.update("update listings set name=?,brand=?,category=?,year=?,history=?,price=?,movement=?,size=?,water=?,image=?,stock=?,reference=?,source=? where id=? and active",args)==1,"Unknown listing");
        }
    }
    public void remove(long id){Assert.isTrue(db.update("update listings set active=false where id=?",id)==1,"Unknown listing");}
}
